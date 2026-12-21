import { Router, type Request, type Response } from "express";
import { fileTypeFromBuffer } from "file-type";
import multer from "multer";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { FILE_ROOT } from "../config/environment";
import { one, run } from "../db/queries";
import { requireAccount } from "../models/auth/session";
import { classScope } from "../models/classes/classes.model";
import { liveBinding, liveDataEnabled } from "../db/live";
import { parseByteRange } from "../models/books/byte-range";
export const filesRoutes = Router();
async function sendProtectedObject(
  req: Request,
  res: Response,
  key: string,
  downloadName?: string,
) {
  const bucket = await liveBinding<R2Bucket>("PROTECTED_CONTENT");
  if (!bucket) throw new Error("Protected Cloudflare storage is unavailable.");
  const metadata = await bucket.head(key);
  if (!metadata) {
    res.sendStatus(404);
    return;
  }
  const range = parseByteRange(req.headers.range, metadata.size);
  if (range === "invalid") {
    res
      .status(416)
      .set("Accept-Ranges", "bytes")
      .set("Content-Range", `bytes */${metadata.size}`)
      .end();
    return;
  }
  const headOnly = req.method === "HEAD";
  const object = headOnly
    ? null
    : await bucket.get(
        key,
        range
          ? {
              range: {
                offset: range.start,
                length: range.end - range.start + 1,
              },
            }
          : undefined,
      );
  if (!headOnly && !object) {
    res.sendStatus(404);
    return;
  }
  res.set("Cache-Control", "private, no-store");
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Accept-Ranges", "bytes");
  res.type(
    metadata.httpMetadata?.contentType ||
      (key.endsWith(".pdf") ? "application/pdf" : "application/octet-stream"),
  );
  if (downloadName) res.attachment(downloadName);
  res.set("ETag", metadata.httpEtag);
  if (range) {
    const length = range.end - range.start + 1;
    res
      .status(206)
      .set(
        "Content-Range",
        `bytes ${range.start}-${range.end}/${metadata.size}`,
      )
      .set("Content-Length", String(length));
  } else res.set("Content-Length", String(metadata.size));
  if (!object) {
    res.end();
    return;
  }
  await pipeline(
    Readable.fromWeb(
      object.body as unknown as import("node:stream/web").ReadableStream,
    ),
    res,
  );
}
filesRoutes.get("/books/:bookId", async (req, res) => {
  const s = await requireAccount();
  const id = String(req.params.bookId);
  if (!s.accessibleBookIds.includes(id)) {
    res
      .status(403)
      .json({ error: "This book is not assigned to your account." });
    return;
  }
  const b = await one<any>("SELECT * FROM books WHERE id=?", id);
  if (!b) {
    res.sendStatus(404);
    return;
  }
  res.set("Cache-Control", "private, no-store");
  res.set("X-Content-Type-Options", "nosniff");
  if (liveDataEnabled()) {
    await sendProtectedObject(req, res, b.pdf_key);
    return;
  }
  res.sendFile(path.join(FILE_ROOT, b.pdf_key));
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 3 },
}).single("file");
filesRoutes.post("/classwork/upload", upload, async (req, res) => {
  const scope = await classScope(String(req.body.classId), false);
  if (!req.file) throw new Error("Choose a file.");
  const max = scope.session.role === "student" ? 5 : 10;
  if (req.file.size > max * 1024 * 1024)
    throw new Error(`Choose a file up to ${max} MB.`);
  const detected = await fileTypeFromBuffer(req.file.buffer);
  const allowed = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.oasis.opendocument.text",
    "application/rtf",
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/avif",
    "image/heic",
    "image/heif",
  ];
  let mime = detected?.mime;
  if (
    !mime &&
    req.file.originalname.endsWith(".txt") &&
    !req.file.buffer.includes(0)
  )
    mime = "text/plain";
  if (!mime || (!allowed.includes(mime) && mime !== "text/plain"))
    throw new Error("Choose a supported document or image.");
  const id = randomUUID(),
    name = path
      .basename(req.file.originalname.replaceAll("\\", "/"))
      .slice(0, 255),
    key = `${liveDataEnabled() ? "v5/" : ""}classwork/${id}/${name}`;
  const bucket = await liveBinding<R2Bucket>("PROTECTED_CONTENT");
  if (liveDataEnabled()) {
    if (!bucket)
      throw new Error("Protected Cloudflare storage is unavailable.");
    await bucket.put(key, req.file.buffer, {
      httpMetadata: { contentType: mime },
    });
  } else {
    fs.mkdirSync(path.dirname(path.join(FILE_ROOT, key)), { recursive: true });
    fs.writeFileSync(path.join(FILE_ROOT, key), req.file.buffer);
  }
  try {
    await run(
      "INSERT INTO file_uploads VALUES(?,?,?,?,?,?,?)",
      id,
      scope.session.id,
      scope.group.id,
      key,
      name,
      mime,
      new Date().toISOString(),
    );
  } catch (error) {
    if (bucket) await bucket.delete(key);
    else fs.rmSync(path.join(FILE_ROOT, key), { force: true });
    throw error;
  }
  res.json({ fileKey: key, fileName: name, fileType: mime });
});
filesRoutes.get("/classwork/:kind/:id", async (req, res) => {
  const s = await requireAccount();
  const submission = req.params.kind === "submission";
  const row = await one<any>(
    submission
      ? "SELECT s.*,u.class_id FROM class_submissions s JOIN class_items i ON i.id=s.item_id JOIN class_units u ON u.id=i.unit_id WHERE s.id=?"
      : "SELECT i.*,u.class_id FROM class_items i JOIN class_units u ON u.id=i.unit_id WHERE i.id=?",
    req.params.id,
  );
  if (!row?.file_key) {
    res.sendStatus(404);
    return;
  }
  await classScope(row.class_id);
  if (submission && s.role === "student" && s.id !== row.user_id) {
    res.sendStatus(403);
    return;
  }
  res.set("Cache-Control", "private, no-store");
  res.set("X-Content-Type-Options", "nosniff");
  if (liveDataEnabled()) {
    await sendProtectedObject(req, res, row.file_key, row.file_name);
    return;
  }
  res.download(path.join(FILE_ROOT, row.file_key), row.file_name);
});
