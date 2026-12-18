export const ROLES = [
  { value: "USER", label: "일반 회원" },
  { value: "ADMIN", label: "관리자" },
];

export const PAGE_SIZE = 10;

export const getRoleLabel = (role) =>
  ROLES.find((item) => item.value === role)?.label ?? role;

export const formatDateTime = (value) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

// 지금부터 hours 시간 뒤를 datetime-local 형식(로컬 시각, 분 단위)으로 돌려준다.
const getLocalDateTimeAfterHours = (hours) => {
  const date = new Date(Date.now() + hours * 60 * 60 * 1000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};

export const getMinimumExpiry = () => getLocalDateTimeAfterHours(1);

// 공유링크 종류. SIGNUP: 신규 가입, RETURN: 기존 회원 재접속(1회용)
export const LINK_TYPES = { SIGNUP: "SIGNUP", RETURN: "RETURN" };

export const getLinkTypeLabel = (type) =>
  type === LINK_TYPES.RETURN ? "재접속" : "가입";

// 재접속 링크 유효 시간. 회원에게 바로 보내는 용도라 짧게 둔다.
export const RETURN_LINK_VALID_HOURS = 24;

export const getReturnLinkExpiry = () =>
  getLocalDateTimeAfterHours(RETURN_LINK_VALID_HOURS);
