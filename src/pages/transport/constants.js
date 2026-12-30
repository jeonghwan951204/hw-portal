export const input = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
export const card = "rounded-xl border border-slate-200 bg-white p-4 shadow-sm";
export const normalize = value => value.replace(/[\s-]/g, "").toUpperCase();
const phase = { SIGN: "서명 중", REVIEW: "저장 완료 · 계근 확인 중" };
const consentPendingLabel = "기사 정보 등록 동의 대기";
export const phaseLabel = job => job.consentPending ? consentPendingLabel : phase[job.phase];
export const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
export const company = { HOJAE: "㈜호재메탈", WOONAM: "㈜우남비철유통" };
const tabletNames = { 1: "호재사무실", 2: "우남사무실" };
export const tabletName = id => tabletNames[id] ?? (id == null ? "태블릿" : `태블릿 ${id}`);
export const fmtTime = value => value?.replace("T", " ").slice(0, 16) || "—";
export const status = t => !t.registered ? "미등록" : t.busy ? "사용 중"
  : t.ready ? (t.online ? "대기" : "대기 · 푸시 가능") : t.online ? "초기화 중" : "오프라인";
export const reviewResult = { CONFIRMED: "기사 확인", STAFF: "기사 미확인", SKIPPED: "확인 생략" };
export const documentStatus = doc => {
  if (doc.result === "CONSENT_PENDING") return consentPendingLabel;
  return doc.phase === "REVIEW" ? "계근 확인 중" : reviewResult[doc.result] || "—";
};
