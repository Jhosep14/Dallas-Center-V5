"use client";

import { useEffect, useState } from "react";
import { Play, RotateCcw, Volume2 } from "lucide-react";
import s from "./bedroom.module.css";

const bars = 48;
const blank = Array<number>(bars).fill(10);
const time = (seconds: number) =>
  "0:" + String(Math.round(seconds)).padStart(2, "0");

type Playback = {
  src: string;
  progress: number;
  playing: boolean;
  limited: boolean;
  disabled: boolean;
  plays: number;
  practice: boolean;
  listen: () => void;
};

export default function Player({
  src,
  progress,
  playing,
  limited,
  disabled,
  plays,
  practice,
  listen,
}: Playback) {
  const [wave, setWave] = useState({ peaks: blank, seconds: 0 });
  useEffect(() => {
    const abort = new AbortController();
    async function measure() {
      const response = await fetch(src, { signal: abort.signal });
      const data = await response.arrayBuffer();
      const buffer = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(
        data,
      );
      const pcm = buffer.getChannelData(0);
      const width = Math.ceil(pcm.length / bars);
      const peaks = blank.map((_, i) => {
        const chunk = pcm.subarray(width * i, width * (i + 1));
        let peak = 0;
        for (const sample of chunk) peak = Math.max(peak, Math.abs(sample));
        return Math.max(8, Math.sqrt(peak) * 100);
      });
      if (!abort.signal.aborted) setWave({ peaks, seconds: buffer.duration });
    }
    measure().catch(() => {
      if (!abort.signal.aborted) setWave({ peaks: blank, seconds: 0 });
    });
    return () => abort.abort();
  }, [src]);

  const label = playing
    ? "Reproduciendo"
    : limited
      ? "Sin repeticiones"
      : plays
        ? "Repetir"
        : "Escuchar";
  return (
    <div>
      <button
        className={s.transport}
        aria-label={label}
        disabled={disabled || playing || limited}
        onClick={listen}
      >
        <span className={s.disc}>
          {playing ? (
            <Volume2 />
          ) : plays ? (
            <RotateCcw />
          ) : (
            <Play fill="currentColor" />
          )}
        </span>
        <span className={s.sound}>
          <span className={s.wave} aria-hidden="true">
            {wave.peaks.map((peak, i) => (
              <i
                data-played={i / bars < progress}
                key={i}
                style={{ height: peak + "%" }}
              />
            ))}
          </span>
          <span className={s.caption}>
            {label}
            <span>{wave.seconds > 0 && time(wave.seconds)}</span>
          </span>
        </span>
      </button>
      {!practice && (
        <p className={s.replays}>
          Repeticiones disponibles · {Math.min(2, 3 - plays)} de 2
        </p>
      )}
    </div>
  );
}
