import { apiFetch } from "../../../utils/api";

const ERROR_MESSAGES = {
  NOTICE_NOT_FOUND: "공지사항 또는 본문 이미지를 찾을 수 없습니다.",
  NOTICE_FORBIDDEN: "본인이 작성한 공지사항만 수정하거나 삭제할 수 있습니다.",
  NOTICE_INVALID_CONTENT: "제목과 본문을 확인해 주세요. 제목은 최대 200자입니다.",
  NOTICE_INVALID_IMAGE: "3MB 이하의 JPG, PNG, GIF를 최대 5장 넣을 수 있습니다. 이미지 크기와 형식을 확인해 주세요.",
  FORBIDDEN: "공지사항에 접근할 권한이 없습니다.",
};

async function request(path, options, fallback) {
  const response = await apiFetch(path, options);
  if (response.ok) return response;

  const error = await response.json().catch(() => ({}));
  throw new Error(ERROR_MESSAGES[error.code] || error.message || fallback);
}

export async function getNotices(page, signal) {
  const response = await request(`/api/notices?page=${page}`, { signal }, "공지사항 목록을 불러오지 못했습니다.");
  return response.json();
}

export async function getNotice(id, signal) {
  const response = await request(`/api/notices/${encodeURIComponent(id)}`, { signal }, "공지사항을 불러오지 못했습니다.");
  return response.json();
}

export async function getNoticeImage(id, imageId, signal) {
  const response = await request(`/api/notices/${encodeURIComponent(id)}/images/${imageId}`, { signal }, "본문 이미지를 불러오지 못했습니다.");
  return response.blob();
}

export async function saveNotice(id, notice, files) {
  const body = new FormData();
  body.append("notice", new Blob([JSON.stringify(notice)], { type: "application/json" }));
  files.forEach((file, imageId) => body.append("images", file, imageId));
  const response = await request(
    id ? `/api/notices/${encodeURIComponent(id)}` : "/api/notices",
    { method: id ? "PUT" : "POST", body },
    "공지사항을 저장하지 못했습니다.",
  );
  return response.json();
}

export async function deleteNotice(id) {
  await request(`/api/notices/${encodeURIComponent(id)}`, { method: "DELETE" }, "공지사항을 삭제하지 못했습니다.");
}
