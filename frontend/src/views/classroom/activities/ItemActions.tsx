import { useState } from "react";
import { mvc as m } from "@/styles/mvc";
import { useAccount } from "@/views/components/AccountProvider";

export function ItemActions({
  title,
  kind,
  onRename,
  onRemove,
}: {
  title: string;
  kind: string;
  onRename: (title: string) => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const { t, locale } = useAccount(),
    [busy, setBusy] = useState(false);
  const es = locale === "es";
  return (
    <details
      className={m("classwork-item-actions")}
      name="classwork-item-actions"
    >
      <summary
        className={m("classwork-item-actions-trigger")}
        aria-label={`${t("Actions")}: ${title}`}
      >
        <svg
          viewBox="0 0 20 20"
          width="20"
          height="20"
          fill="currentColor"
          aria-hidden="true"
        >
          <circle cx="4" cy="10" r="1.5" />
          <circle cx="10" cy="10" r="1.5" />
          <circle cx="16" cy="10" r="1.5" />
        </svg>
      </summary>
      <div className={m("classwork-item-actions-menu")}>
        <form
          className="grid gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            try {
              await onRename(
                String(new FormData(event.currentTarget).get("title")),
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className={m("form-field")}>
            <label>
              {kind === "unit" ? t("Unit title") : t("Title")}
              <input
                name="title"
                defaultValue={title}
                maxLength={120}
                required
              />
            </label>
          </div>
          <button
            className={m("classwork-item-action justify-self-start")}
            disabled={busy}
          >
            {t("Rename")}
          </button>
        </form>
        <details className="border-t border-[#3a3a3e] pt-2">
          <summary className={m("classwork-item-action text-rose-300")}>
            {t("Remove")}
          </summary>
          <p className="text-sm text-muted">
            {es
              ? "Se eliminará este contenido y sus elementos relacionados."
              : "This removes this item and its related content."}
          </p>
          <button
            className={m(
              "classwork-item-action justify-self-start text-rose-300",
            )}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onRemove();
              } finally {
                setBusy(false);
              }
            }}
          >
            {es ? "Confirmar eliminación" : "Confirm removal"}
          </button>
        </details>
      </div>
    </details>
  );
}
