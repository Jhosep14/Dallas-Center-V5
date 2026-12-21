"use client";
import layout from "./game-level-picker.module.css";

import { useAccount } from "@/views/components/AccountProvider";
import {
  getGameContentLevels,
  isGameCode,
  PLAYABLE_LEVELS,
} from "@/views/games/shared/vocabulary/game-eligibility";
import type { ProgressionLevel } from "@/views/games/shared/vocabulary/vocabulary.types";

export function GameLevelSelect<Level extends string>({
  label,
  ariaLabel,
  value,
  options,
  onChange,
  disabled,
  className = "",
}: Readonly<{
  label: string;
  ariaLabel?: string;
  value: Level;
  options: readonly { value: Level; label: string; disabled?: boolean }[];
  onChange: (value: Level) => void;
  disabled?: boolean;
  className?: string;
}>) {
  return (
    <label className={`${layout.levelControl} ${className}`}>
      {label}
      <select
        className={layout.levelSelect}
        aria-label={ariaLabel}
        disabled={disabled}
        value={value}
        onChange={(event) => {
          const option = options.find(
            (item) => item.value === event.target.value,
          );
          if (option && !option.disabled) onChange(option.value);
        }}
      >
        {options.map((option) => (
          <option
            className="bg-[#f8f6ef] text-[#15171a]"
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function GameLevelPicker({ gameCode }: Readonly<{ gameCode: string }>) {
  const levels = isGameCode(gameCode)
    ? getGameContentLevels(gameCode)
    : PLAYABLE_LEVELS;
  const { activeLevel, locale, session, setDeveloperLevel } = useAccount();
  if (session?.role !== "admin") return null;
  return (
    <GameLevelSelect<ProgressionLevel>
      className={layout.levelPosition}
      label={locale === "es" ? "NIVEL DEV" : "DEV LEVEL"}
      ariaLabel={
        locale === "es"
          ? "Elegir nivel del juego para desarrollo"
          : "Choose developer game level"
      }
      options={levels.map((level) => ({ value: level, label: level }))}
      value={activeLevel}
      onChange={setDeveloperLevel}
    />
  );
}
