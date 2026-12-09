import { apiFetch } from "../../../utils/api";

const BASE_PATH = "/api/admin/scheduled-messages";

// 오류 응답 { code, message } 의 message 를 그대로 사용자에게 보여 준다.
const parseResponse = async (res) => {
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    let code = null;
    try {
      const body = await res.clone().json();
      if (body?.message) message = body.message;
      code = body?.code ?? null;
    } catch {
      const text = await res.text().catch(() => "");
      if (text) message = text;
    }
    const error = new Error(message);
    error.status = res.status;
    error.code = code;
    throw error;
  }

  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
};

const jsonRequest = (method, body) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const fetchScheduledMessages = async () =>
  parseResponse(await apiFetch(BASE_PATH));

export const fetchScheduledMessage = async (id) =>
  parseResponse(await apiFetch(`${BASE_PATH}/${id}`));

export const createScheduledMessage = async (payload) =>
  parseResponse(await apiFetch(BASE_PATH, jsonRequest("POST", payload)));

// 수정 내용은 다음 발송부터 적용된다.
export const updateScheduledMessage = async (id, payload) =>
  parseResponse(await apiFetch(`${BASE_PATH}/${id}`, jsonRequest("PUT", payload)));

export const deleteScheduledMessage = async (id) =>
  parseResponse(await apiFetch(`${BASE_PATH}/${id}`, { method: "DELETE" }));

// 모든 발송 대상으로 바로 발송 → { sent, content, skippedReason, targets: [{ platform, channel, sent, error }] }
export const sendScheduledMessage = async (id) =>
  parseResponse(await apiFetch(`${BASE_PATH}/${id}/send`, { method: "POST" }));

// 저장 전 미리보기 (발송 안 함). payload.platforms 로 글자 수 제한을 확인할 메신저를 넘긴다.
// → { content, length, maxLength, exceedsLimit }
export const previewScheduledMessage = async (payload) =>
  parseResponse(await apiFetch(`${BASE_PATH}/preview`, jsonRequest("POST", payload)));

// [{ type, label, description, defaultContent, defaultSettings, variables }]
export const fetchDataSources = async () =>
  parseResponse(await apiFetch(`${BASE_PATH}/data-sources`));

// [{ platform, label, maxLength, channels: ["default"], available }]. available 이 false 면 채널 목록 조회 실패
export const fetchChannels = async () =>
  parseResponse(await apiFetch(`${BASE_PATH}/channels`));
