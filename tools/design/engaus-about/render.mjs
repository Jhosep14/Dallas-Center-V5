/**
 * Render the About Us review films and their posters.
 * Run with Node after installing project dependencies. Requires Chrome,
 * FFmpeg with libx264, and cwebp. The films use local artwork and no network.
 */
import { chromium } from "playwright";
import { readFile, mkdir, mkdtemp } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const publicDirectory = fileURLToPath(
  new URL("../../../frontend/public/", import.meta.url),
);
const outputDirectory = join(publicDirectory, "design/about/motion");
const frames = await mkdtemp(join(tmpdir(), "engaus-about-"));
const sceneFile = fileURLToPath(new URL("./scenes.js", import.meta.url));
const frameRate = 30;
const duration = 6;
const posterTimes = { party: "2.17", connections: "2.47", hidden: "2.05" };
const images = {
  doll: "assets/hidden-vocabulary/doll_2_med.webp",
  top: "assets/hidden-vocabulary/doll_2_med_top.webp",
  bot: "assets/hidden-vocabulary/doll_2_med_bottom.webp",
  tv: "assets/hidden-words/hidden-tv-ff0dc9ba.svg",
  skate: "assets/hidden-words/hidden-ice-skating.webp",
  bike: "assets/hidden-words/modern-photos/mountain-biking.webp",
};

async function run(command, args) {
  const child = spawn(command, args, { stdio: "inherit" });
  const [status] = await once(child, "exit");
  if (status !== 0) throw new Error(`${command} exited with code ${status}`);
}

async function exportFilm(page, name) {
  const videoFile = join(outputDirectory, `${name}.mp4`);
  const poster = join(frames, `${name}.png`);
  const encoder = spawn(
    "ffmpeg",
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      String(frameRate),
      "-vcodec",
      "png",
      "-i",
      "-",
      "-an",
      "-c:v",
      "libx264",
      "-crf",
      "21",
      "-preset",
      "fast",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-threads",
      "3",
      videoFile,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const finished = once(encoder, "exit");
  try {
    for (let frame = 0; frame < duration * frameRate; frame += 1) {
      const png = await page.evaluate(
        ([scene, time]) => window.render(scene, time),
        [name, frame / frameRate],
      );
      if (!encoder.stdin.write(Buffer.from(png, "base64"))) {
        await once(encoder.stdin, "drain");
      }
    }
  } finally {
    encoder.stdin.end();
  }
  const [status] = await finished;
  if (status !== 0) throw new Error(`Video encoding failed for ${name}`);
  await run("ffmpeg", [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-ss",
    posterTimes[name],
    "-i",
    videoFile,
    "-frames:v",
    "1",
    "-update",
    "1",
    poster,
  ]);
  await run("cwebp", [
    "-quiet",
    "-q",
    "83",
    poster,
    "-o",
    join(outputDirectory, `${name}.webp`),
  ]);
}

await mkdir(outputDirectory, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  await page.setContent("<canvas></canvas>");
  await page.addScriptTag({ path: sceneFile });
  const files = await Promise.all(
    Object.entries(images).map(async ([key, path]) => {
      const contents = await readFile(join(publicDirectory, path));
      const mime = path.endsWith(".svg") ? "image/svg+xml" : "image/webp";
      return [key, `data:${mime};base64,${contents.toString("base64")}`];
    }),
  );
  await page.evaluate(
    (sources) => window.loadMedia(sources),
    Object.fromEntries(files),
  );
  for (const name of Object.keys(posterTimes)) {
    await exportFilm(page, name);
    console.log(`Rendered ${name}`);
  }
} finally {
  await browser.close();
}
