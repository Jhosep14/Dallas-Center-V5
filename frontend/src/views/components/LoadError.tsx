"use client";
import { useAccount } from "./AccountProvider";

export function LoadError({
  message,
  retry,
}: {
  message: string;
  retry: () => Promise<unknown>;
}) {
  const { t } = useAccount();
  return (
    <div className="feedback error" role="alert">
      {t(message)}{" "}
      <button
        type="button"
        className="text-button"
        onClick={() => void retry()}
      >
        {t("Try again")}
      </button>
    </div>
  );
}
