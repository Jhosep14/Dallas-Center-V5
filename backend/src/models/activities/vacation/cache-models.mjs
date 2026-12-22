// Optional first-party hosting for the local demo. Never uploads student data.
import { createRequire } from "node:module";
import { mkdir, writeFile, copyFile, rename, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createWriteStream } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(
  new URL(
    "../../../../../frontend/public/assets/vacation/models/",
    import.meta.url,
  ),
);
const requireFromFront = createRequire(resolve(root, "cache.cjs"));
const ort = dirname(
  createRequire(requireFromFront.resolve("@huggingface/transformers")).resolve(
    "onnxruntime-web",
  ),
);
await mkdir(root, { recursive: true });
for (const ext of ["mjs", "wasm"]) {
  const f = "ort-wasm-simd-threaded.asyncify." + ext;
  await copyFile(resolve(ort, f), resolve(root, f));
}
const repos = [
  [
    "vpalmisano/cohere-nano-web",
    "ef09966f91aba07f3c0e4c0bb5f5165fca77e5ce",
    [
      "LICENSE",
      "alignment_tokenizer.json",
      "manifest.json",
      "tokenizer.json",
      ...[0, 1, 2, 3].map((i) => "weights-00" + i + ".bin"),
    ],
  ],
  [
    "LiquidAI/LFM2.5-230M-ONNX",
    "c6f46e4e3f885ebcad164d14059a49f90e27eb4d",
    [
      "LICENSE",
      "chat_template.jinja",
      "config.json",
      "generation_config.json",
      "tokenizer.json",
      "tokenizer_config.json",
      "onnx/model_q4.onnx",
      "onnx/model_q4.onnx_data",
    ],
  ],
  [
    "onnx-community/whisper-tiny.en",
    "794207fec2761281fe63a23a94b7e9f53a4efbc1",
    [
      "config.json",
      "generation_config.json",
      "tokenizer.json",
      "tokenizer_config.json",
      "preprocessor_config.json",
      "onnx/decoder_model_merged_quantized.onnx",
      "onnx/encoder_model_quantized.onnx",
    ],
  ],
];
await Promise.all(
  repos.map(async ([id, rev, files]) => {
    for (const f of files) {
      const out = resolve(root, id, f);
      if ((await stat(out).catch(() => null))?.size) continue;
      await mkdir(dirname(out), { recursive: true });
      const response = await fetch(
        "https://huggingface.co/" + id + "/resolve/" + rev + "/" + f,
      );
      if (!response.ok) throw Error(f + " " + response.status);
      await pipeline(
        Readable.fromWeb(response.body),
        createWriteStream(out + ".tmp"),
      );
      await rename(out + ".tmp", out);
      console.log(id, f);
    }
  }),
);
await writeFile(
  resolve(root, "ready.json"),
  JSON.stringify(repos.map(([id, rev]) => ({ id, rev }))),
);
