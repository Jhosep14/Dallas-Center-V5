"""Render provisional voice samples and dialogue using VoiceStudio's local Kokoro install."""
import argparse
import json
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import soundfile as sf

parser = argparse.ArgumentParser()
parser.add_argument('--studio', type=Path, default=Path('/Volumes/Briana/VoiceStudio'))
parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[5] / 'frontend/public/assets/vacation')
parser.add_argument('--missing', action='store_true', help='Only render new lines')
parser.add_argument('--fixtures', type=Path, help='Also create isolated microphone test clips outside public assets')
args = parser.parse_args()
cache = args.studio / 'models'
os.environ.update(HF_HUB_CACHE=str(cache), HF_HUB_OFFLINE='1', HF_HOME=str(cache), HF_HUB_DISABLE_TELEMETRY='1')
from mlx_audio.tts.utils import load_model
import mlx.core as mx

snapshot = next(p for p in (cache / 'models--mlx-community--Kokoro-82M-bf16/snapshots').iterdir()
                if (p / 'kokoro-v1_0.safetensors').is_file())
model = load_model(snapshot, model_type='kokoro')
lines = json.loads(Path(__file__).with_name('lines.json').read_text())
voices = {
    'warm': ({'af_heart': .55, 'af_sarah': .30, 'af_bella': .15}, .93),
    'bright': ({'af_nova': .5, 'af_bella': .35, 'af_heart': .15}, .97)
}


def record(text, voice, speed, path):
    if args.missing and path.is_file():
        return
    chunks = list(model.generate(text=text, voice=str(voice), speed=speed, lang_code='a'))
    audio = np.concatenate([np.asarray(chunk.audio).flatten() for chunk in chunks])
    if not np.isfinite(audio).all() or np.max(np.abs(audio)) < .01:
        raise ValueError(f'Invalid audio for {path}')
    path.parent.mkdir(parents=True, exist_ok=True)
    wav = scratch / 'line.wav'
    sf.write(wav, audio, chunks[0].sample_rate, subtype='PCM_24')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-nostdin', '-i', str(wav),
                    '-af', 'adelay=65:all=1,apad=pad_dur=0.10,loudnorm=I=-18:TP=-2:LRA=7',
                    '-ac', '1', '-ar', '24000', '-b:a', '96k', str(path)], check=True)
    print(path.parent.name, path.name, flush=True)


with TemporaryDirectory() as directory:
    scratch = Path(directory)
    for label, (mix, rate) in voices.items():
        blend = sum(mx.load(str(snapshot / 'voices' / f'{name}.safetensors'))['voice'] * weight
                    for name, weight in mix.items())
        voice = scratch / f'af_{label}.safetensors'
        mx.save_safetensors(str(voice), {'voice': blend})
        for key, text in lines.items():
            record(text, voice, rate, args.output / label / f'{key}.mp3')
    if args.fixtures:
        for key, text in enumerate(["Hi, I'm Alex.", "I'm great, thank you. And you?", "I'm from Peru, but I live in Canada.",
                                    "I'm Peruvian.", "Toronto.", "I'm a teacher.", "Four one six, five five five, zero one four two."]):
            record(text, snapshot / 'voices/am_michael.safetensors', .92, args.fixtures / f'{key}.wav')
