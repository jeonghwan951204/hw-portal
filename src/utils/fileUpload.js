import { apiFetch } from "./api";

const readUploadResponse = async (response) => {
  if (response.ok) return response.json();

  let message = `HTTP ${response.status}`;
  try {
    const error = await response.clone().json();
    if (error?.message) message = error.message;
  } catch {
    const text = await response.text().catch(() => "");
    if (text) message = text;
  }
  const uploadError = new Error(message);
  uploadError.status = response.status;
  throw uploadError;
};

export async function uploadStoredFile(file) {
  const prepared = await readUploadResponse(await apiFetch("/api/files/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      originalFilename: file.name,
      contentType: file.type || "application/octet-stream",
      fileSize: file.size,
    }),
  }));
  if (!prepared.data?.fileId || !prepared.data?.uploadUrl) {
    throw new Error(`${file.name} 파일의 업로드 정보를 받지 못했습니다.`);
  }

  const { fileId, uploadUrl, requiredHeaders = {} } = prepared.data;
  const headers = new Headers();
  Object.entries(requiredHeaders).forEach(([name, values]) => {
    headers.set(name, Array.isArray(values) ? values.join(",") : values);
  });

  const uploaded = await fetch(uploadUrl, { method: "PUT", headers, body: file });
  if (!uploaded.ok) throw new Error(`${file.name} 파일 업로드에 실패했습니다.`);

  await readUploadResponse(await apiFetch(`/api/files/${fileId}/complete`, { method: "POST" }));
  return fileId;
}
