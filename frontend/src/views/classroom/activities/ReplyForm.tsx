import { useState } from "react";
import { action } from "@/graphql/useResource";
import { mvc as m } from "@/styles/mvc";
import { useAccount } from "@/views/components/AccountProvider";

export function ReplyForm({
  classId,
  itemId,
  refresh,
}: {
  classId: string;
  itemId: string;
  refresh: () => Promise<void>;
}) {
  const { t } = useAccount(),
    [error, setError] = useState("");
  return (
    <form
      className={m("classwork-form")}
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        try {
          setError("");
          await action("/api/classwork/participate", {
            classId,
            itemId,
            kind: "reply",
            message: new FormData(form).get("message"),
          });
          form.reset();
          await refresh();
        } catch (error) {
          setError(error instanceof Error ? error.message : String(error));
        }
      }}
    >
      <div className={m("form-field")}>
        <label>
          {t("Reply")}
          <textarea name="message" rows={2} maxLength={2000} required />
        </label>
      </div>
      {error && (
        <p className={m("form-feedback")} role="alert">
          {error}
        </p>
      )}
      <button className={m("button button-outline")}>{t("Reply")}</button>
    </form>
  );
}
