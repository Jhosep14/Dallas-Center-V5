// Run from this folder with node prepare.mjs /path/to/output [--mac | --voice "Voice name"]
// A plain export has no dependency on the recording tools.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const tracks = JSON.parse(
  readFileSync(new URL("./bedroom.json", import.meta.url)),
);
const [folder, mode, voice] = process.argv.slice(2);
if (
  !folder ||
  (mode && !["--voice", "--mac"].includes(mode)) ||
  (mode === "--voice" && !voice)
)
  throw new Error("Use node prepare.mjs OUTPUT_FOLDER [--mac | --voice NAME]");
const studio =
  process.env.VOICESTUDIO_CLI ||
  "/Volumes/Briana/Applications/VoiceStudio.app/Contents/Resources/cli/voicestudio";
mkdirSync(folder, { recursive: true });
const rows = [["filename", "English", "Español"]];
for (const [i, track] of tracks.entries()) {
  const stem = String(i + 1).padStart(2, "0");
  const txt = join(folder, stem + ".txt");
  const master = join(folder, stem + (mode === "--mac" ? ".aiff" : ".wav"));
  const mp3 = join(folder, stem + ".mp3");
  writeFileSync(txt, track.english + "\n");
  rows.push([stem + ".mp3", track.english, track.spanish]);
  if (!mode) continue;
  if (existsSync(master) || existsSync(mp3))
    throw new Error("Choose a new recording folder to keep existing audio.");
  if (mode === "--voice")
    execFileSync(
      studio,
      [
        "speak",
        "--voice",
        voice,
        "--text-file",
        txt,
        "--speed",
        "0.92",
        "-o",
        master,
      ],
      { stdio: "inherit" },
    );
  else
    execFileSync("/usr/bin/say", [
      "-v",
      "Samantha",
      "-r",
      "137",
      "-o",
      master,
      "-f",
      txt,
    ]);
  execFileSync(
    "ffmpeg",
    [
      "-nostdin",
      "-n",
      "-v",
      "error",
      "-i",
      master,
      "-af",
      "adelay=160:all=1,apad=pad_dur=0.25,loudnorm=I=-18:TP=-2:LRA=7",
      "-ar",
      "44100",
      "-ac",
      "1",
      "-b:a",
      "112k",
      mp3,
    ],
    { stdio: "inherit" },
  );
}
writeFileSync(
  join(folder, "Bedroom A1.txt"),
  tracks.map((t) => t.english).join("\n\n") + "\n",
);
writeFileSync(
  join(folder, "Bedroom A1.csv"),
  "\uFEFF" +
    rows
      .map((row) => row.map((v) => JSON.stringify(v)).join(","))
      .join("\r\n") +
    "\r\n",
);
