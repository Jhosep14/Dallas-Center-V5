export async function uploadFile(classId: string, file: File) {
  const form = new FormData();
  form.set("classId", classId);
  form.set("file", file);
  const response = await fetch("/api/classwork/upload", {
    method: "POST",
    body: form,
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "File upload failed.");
  return payload;
}
