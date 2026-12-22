import BASE_URL, { apiFetch } from "../../../utils/api";

export async function request(path, method = "GET", body, deviceAuth, signal) {
  const headers = {};
  if (deviceAuth) headers.Authorization = deviceAuth;
  const image = body instanceof Blob;
  if (body != null) headers["Content-Type"] = image ? "image/jpeg" : "application/json";
  const response = await apiFetch("/api/" + path, {
    method, headers, signal, cache: "no-store",
    body: body == null ? undefined : image ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const error = new Error(data.message || "요청을 처리하지 못했습니다. 연결을 확인해 주세요.");
    error.code = data.code;
    error.status = response.status;
    throw error;
  }
  if (/application\/pdf|image\/jpeg/.test(response.headers.get("content-type"))) return response.blob();
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export const office = (path, ...args) => request("transport/" + path, ...args);
export const admin = (path, ...args) => request("admin/transport/" + path, ...args);
export const device = (auth, path, method = "GET", body, signal) =>
  request("transport-device/" + path, method, body, auth, signal);

export function subscribe(auth, refresh) {
  let socket, timer;
  let closed = false;
  const retry = () => { if (!closed) timer = setTimeout(connect, 8000); };
  async function connect() {
    try {
      const { ticket } = auth ? await device(auth, "ticket", "POST") : await office("ticket", "POST");
      if (closed) return;
      const url = new URL(BASE_URL + "/api/transport-events", window.location.href);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      socket = new WebSocket(url);
      socket.onopen = () => socket.send(ticket);
      socket.onmessage = refresh;
      socket.onclose = retry;
    } catch { retry(); }
  }
  connect();
  return () => { closed = true; clearTimeout(timer); socket?.close(); };
}
