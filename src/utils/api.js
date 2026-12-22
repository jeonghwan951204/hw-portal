import {
  getAccessToken,
  getRefreshToken,
  setAccessToken,
  clearTokens,
} from "./auth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

const ACCESS_TOKEN_EXPIRED = "ACCESS_TOKEN_EXPIRED";
const CLEAR_TOKEN_ERROR_CODES = new Set([
  "AUTH_REQUIRED",
  "INVALID_ACCESS_TOKEN",
  "INVALID_REFRESH_TOKEN",
  "ACCOUNT_UNAVAILABLE",
]);

// 동시에 여러 요청이 401 을 받아도 재발급은 한 번만 수행하도록 공유
let refreshPromise = null;

const getErrorCode = async (res) => {
  try {
    const data = await res.clone().json();
    return data?.code ?? null;
  } catch {
    return null;
  }
};

const clearTokensByErrorCode = (errorCode) => {
  if (CLEAR_TOKEN_ERROR_CODES.has(errorCode)) {
    clearTokens();
  }
};

/**
 * refreshToken 으로 accessToken 재발급
 * @returns {Promise<string|null>} 새 accessToken, 실패 시 null
 */
const refreshAccessToken = () => {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return Promise.resolve(null);

  if (!refreshPromise) {
    refreshPromise = fetch(`${BASE_URL}/api/auth/token/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const errorCode = await getErrorCode(res);
          clearTokensByErrorCode(errorCode);
          return null;
        }
        const data = await res.json();
        setAccessToken(data.accessToken);
        return data.accessToken;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

const withAuthHeader = (options, token) => {
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return { ...options, headers };
};

/**
 * BASE_URL 기반 fetch 래퍼.
 * - accessToken 이 있으면 Authorization: Bearer 헤더를 자동 첨부
 * - ACCESS_TOKEN_EXPIRED 응답 시 refreshToken 으로 재발급 후 1회 재시도
 * - 인증 복구가 불가능한 에러 코드에서만 저장된 토큰 제거
 * @param {string} path  - "/api/lme/price" 형태의 경로
 * @param {RequestInit} options - fetch 옵션
 */
export const apiFetch = async (path, options = {}) => {
  const url = `${BASE_URL}${path}`;

  // 전용 태블릿은 회원 토큰과 갱신 절차를 공유하지 않는다.
  if (path.startsWith("/api/transport-device/")) return fetch(url, options);
  let res = await fetch(url, withAuthHeader(options, getAccessToken()));
  let errorCode = res.status === 401 ? await getErrorCode(res) : null;

  // 액세스 토큰 만료 → 재발급 후 재시도
  if (errorCode === ACCESS_TOKEN_EXPIRED && getRefreshToken()) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      res = await fetch(url, withAuthHeader(options, newToken));
      errorCode = res.status === 401 ? await getErrorCode(res) : null;
    }
  }

  clearTokensByErrorCode(errorCode);

  return res;
};

export default BASE_URL;
