"""Use the local VoiceStudio MLX environment and already installed Kokoro weights."""
import argparse
import json
import os
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

parser = argparse.ArgumentParser(description="Record the seven A1 bedroom tracks offline")
parser.add_argument("output", type=Path)
parser.add_argument("--studio", type=Path, default=Path("/Volumes/Briana/VoiceStudio"))
parser.add_argument("--speed", type=float, default=0.9)
parser.add_argument("--voice", default="af_heart")
args = parser.parse_args()
os.environ.update(HF_HUB_CACHE=str(args.studio / "models"), HF_HUB_OFFLINE="1",
                  HF_HOME=str(args.studio / "models"), HF_HUB_DISABLE_TELEMETRY="1")
from mlx_audio.tts.utils import load_model

root = args.studio / "models/models--mlx-community--Kokoro-82M-bf16/snapshots"
snapshot = next(p for p in sorted(root.iterdir(), key=lambda p:p.stat().st_mtime, reverse=True)
                if (p / "kokoro-v1_0.safetensors").is_file() and
                (p / "voices" / f"{args.voice}.safetensors").is_file())
model = load_model(snapshot, model_type="kokoro")
voice = str(snapshot / "voices" / f"{args.voice}.safetensors")
tracks = json.loads(Path(__file__).with_name("bedroom.json").read_text())
args.output.mkdir(parents=True, exist_ok=True)
for i, track in enumerate(tracks, 1):
    wav = args.output / f"{i:02}.wav"
    mp3 = wav.with_suffix(".mp3")
    if wav.exists() or mp3.exists():
        raise FileExistsError(f"Choose a fresh output directory before recording {wav}")
    parts = list(model.generate(text=track["english"], voice=voice, speed=args.speed, lang_code="a"))
    samples = np.concatenate([np.array(part.audio).flatten() for part in parts])
    if not np.isfinite(samples).all() or np.max(np.abs(samples)) < 0.01:
        raise ValueError(f"Invalid audio at {i}")
    sf.write(wav, samples, parts[0].sample_rate, subtype="PCM_24")
    subprocess.run(["ffmpeg","-v","error","-nostdin","-n","-i",str(wav),"-af",
        "adelay=125:all=1,apad=pad_dur=0.2,loudnorm=I=-18:TP=-2:LRA=7",
        "-ac","1","-ar","44100","-b:a","128k","-metadata","artist=Kokoro / "+args.voice,
        "-metadata","title=Bedroom A1 · "+str(i),str(mp3)], check=True)
    print(mp3.name, round(len(samples) / parts[0].sample_rate, 2), track["english"], flush=True)
print("Local Kokoro model", snapshot, args.voice, args.speed)
