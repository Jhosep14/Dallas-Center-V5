import type { Classwork } from "@/graphql/classroom.types";
import { useEffect, useRef } from "react";
import { action } from "@/graphql/useResource";
import { mvc as m } from "@/styles/mvc";
import { useAccount } from "@/views/components/AccountProvider";
import { uploadFile } from "./uploadFile";

const accepts =
  ".pdf,.docx,.odt,.rtf,.txt,.jpg,.jpeg,.png,.webp,.gif,.avif,.heic,.heif";

type ActivityEditorProps = {
  classId: string;
  options: { id: string; label: string }[];
  units: Classwork["units"];
  editor: string | null;
  setEditor: (id: string | null) => void;
  failure: string;
  setFailure: (message: string) => void;
  refresh: () => Promise<void>;
};

export function ActivityEditor({
  classId,
  options,
  units,
  editor,
  setEditor,
  failure,
  setFailure,
  refresh,
}: ActivityEditorProps) {
  const { t, locale } = useAccount();
  const es = locale === "es";
  const modal = useRef<HTMLDialogElement>(null);
  const posts = units.flatMap((unit) =>
    unit.items.filter((item) => item.kind === "post"),
  );
  useEffect(() => {
    if (editor && !modal.current?.open) modal.current?.showModal();
  }, [editor]);
  function close() {
    modal.current?.close();
    setEditor(null);
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      fd = new FormData(form),
      input = Object.fromEntries(fd);
    try {
      setFailure("");
      const file = fd.get("file") as File | null;
      if (file?.size) Object.assign(input, await uploadFile(classId, file));
      if (editor?.startsWith("student-"))
        await action("/api/classwork/participate", {
          ...input,
          classId,
          itemId: input.postId,
          kind: "submission",
        });
      else await action("/api/classwork", { ...input, classId, kind: editor });
      close();
      await refresh();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }
  }
  const selected = options.find((option) => option.id === editor),
    student = editor?.startsWith("student-"),
    needsUnit = editor && editor !== "unit" && !student,
    needsPost = student,
    needsTitle = editor && !student,
    needsText = editor === "post" || editor === "material",
    needsUrl = ["link", "video", "student-link"].includes(editor || ""),
    needsFile = ["material", "student-file"].includes(editor || "");
  return (
    <dialog
      ref={modal}
      className={m("classwork-editor")}
      aria-labelledby="classwork-editor-title"
      onCancel={() => setEditor(null)}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const box = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < box.left ||
            event.clientX > box.right ||
            event.clientY < box.top ||
            event.clientY > box.bottom
          )
            close();
        }
      }}
    >
      {selected && (
        <section>
          <div className={m("classwork-heading-row")}>
            <h2 className={m("page-section-title")} id="classwork-editor-title">
              {t(selected.label)}
            </h2>
            <button
              type="button"
              className={m("classwork-close-editor")}
              onClick={close}
            >
              {es ? "Cerrar" : "Close"}
            </button>
          </div>
          {failure && (
            <p className={m("form-feedback mt-4")} role="alert">
              {failure}
            </p>
          )}
          <form key={editor} className={m("classwork-form")} onSubmit={save}>
            {needsUnit && (
              <div className={m("form-field")}>
                <label htmlFor="editor-unit">{t("Unit")}</label>
                <select id="editor-unit" name="unitId" required>
                  <option value="">{t("Choose a unit")}</option>
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {needsPost && (
              <div className={m("form-field")}>
                <label htmlFor="editor-post">{t("Post")}</label>
                <select id="editor-post" name="postId" required>
                  <option value="">
                    {es ? "Elige una publicación" : "Choose a post"}
                  </option>
                  {posts.map((post) => (
                    <option value={post.id} key={post.id}>
                      {post.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {needsTitle && (
              <div className={m("form-field")}>
                <label htmlFor="editor-title">
                  {editor === "unit" ? t("Unit title") : t("Title")}
                </label>
                <input
                  id="editor-title"
                  name="title"
                  maxLength={120}
                  required
                />
              </div>
            )}
            {needsText && (
              <div className={m("form-field")}>
                <label htmlFor="editor-message">
                  {editor === "material"
                    ? es
                      ? "Descripción (opcional)"
                      : "Description (optional)"
                    : es
                      ? "Mensaje"
                      : "Message"}
                </label>
                <textarea
                  id="editor-message"
                  name="message"
                  rows={3}
                  maxLength={4000}
                  required={editor === "post"}
                />
              </div>
            )}
            {needsUrl && (
              <div className={m("form-field")}>
                <label htmlFor="editor-url">
                  {editor === "video"
                    ? es
                      ? "URL del video"
                      : "Video URL"
                    : "URL"}
                </label>
                <input
                  id="editor-url"
                  name="url"
                  type="url"
                  placeholder="https://example.com"
                  required
                />
              </div>
            )}
            {needsFile && (
              <div className={m("form-field")}>
                <label htmlFor="editor-file">
                  {editor === "material"
                    ? t("Study material")
                    : es
                      ? "Archivo"
                      : "File"}
                </label>
                <input
                  id="editor-file"
                  name="file"
                  type="file"
                  accept={accepts}
                  required
                />
                {student && (
                  <p className={m("form-hint")}>
                    {es ? "Hasta 5 MB por archivo." : "Up to 5 MB per file."}
                  </p>
                )}
              </div>
            )}
            <button
              className={m("button button-accent")}
              disabled={Boolean(student && !posts.length)}
            >
              {student ? t("Submit work") : es ? "Guardar" : "Save"}
            </button>
          </form>
        </section>
      )}
    </dialog>
  );
}
