export const LIST_PATH = "/admin/scheduled-messages";

// 채널 목록 API 가 실패했을 때 쓰는 메신저 목록. 이때는 채널 이름을 직접 입력한다.
export const FALLBACK_MESSENGERS = [
  { platform: "DISCORD", label: "디스코드", maxLength: 2000, channels: [], available: false },
  { platform: "SLACK", label: "슬랙", maxLength: 40000, channels: [], available: false },
];

// 새 메시지의 기본 발송 대상
export const DEFAULT_TARGETS = [{ platform: "DISCORD", channel: "default" }];

export const getPlatformLabel = (platform, messengers = FALLBACK_MESSENGERS) =>
  messengers.find((messenger) => messenger.platform === platform)?.label ??
  FALLBACK_MESSENGERS.find((messenger) => messenger.platform === platform)?.label ??
  platform;

// { platform, channel } → "디스코드 #default"
export const formatTarget = (target, messengers) =>
  `${target.platformLabel ?? getPlatformLabel(target.platform, messengers)} #${target.channel}`;

export const isSameTarget = (a, b) => a.platform === b.platform && a.channel === b.channel;

// 채널 이름은 서버와 같은 규칙으로 정리한다 (공백 제거, 소문자).
export const normalizeChannel = (channel) => String(channel ?? "").trim().toLowerCase();

// 응답의 발송 대상 → 요청용 { platform, channel }
export const toTargetRequests = (targets = []) =>
  targets.map(({ platform, channel }) => ({ platform, channel }));

export const DAYS = [
  { value: "MONDAY", label: "월" },
  { value: "TUESDAY", label: "화" },
  { value: "WEDNESDAY", label: "수" },
  { value: "THURSDAY", label: "목" },
  { value: "FRIDAY", label: "금" },
  { value: "SATURDAY", label: "토" },
  { value: "SUNDAY", label: "일" },
];

// 알려진 상수만 한글 이름표를 붙이고, 나머지는 키 이름을 그대로 보여 준다.
export const SETTING_LABELS = {
  exportExchangeRates: "수출 기준 환율 (원/USD)",
  exportPriceDeduction: "수출 차감액 (원/kg)",
  itemName: "품목 이름 (품목 관리의 정식 이름)",
  currency: "통화 코드 (예: USD)",
  days: "조회 일수 (오늘 포함, 달력 기준)",
};

export const getSettingLabel = (key) => SETTING_LABELS[key] ?? key;

export const TEMPLATE_HELP = [
  { syntax: "{{변수}}", description: "값 출력" },
  { syntax: "{{#목록}} ... {{/목록}}", description: "목록 반복 (예: {{#contracts}})" },
  { syntax: "{{#조건}} ... {{/조건}}", description: "참이거나 값이 있을 때만 출력 (예: {{#domestic}}, {{#rateDetail}})" },
  { syntax: "{{^조건}} ... {{/조건}}", description: "거짓이거나 값이 없을 때만 출력" },
  { syntax: "{{^-last}} ... {{/-last}}", description: "반복의 마지막 항목이 아닐 때만 출력 (항목 사이 구분선)" },
  { syntax: "{{today}}", description: "발송일 (모든 메시지에서 사용 가능)" },
];

// 상수 기본값의 모양으로 입력란 종류를 정한다.
export const getSettingType = (value) => {
  if (typeof value === "number") return "number";
  if (typeof value === "string") return "string";
  if (typeof value === "boolean") return "boolean";
  if (Array.isArray(value) && value.every((item) => typeof item === "number")) return "numberArray";
  return "unknown";
};

// 서버 응답의 "06:00:00" → 입력란용 "06:00"
export const toTimeInput = (value) => (value ? String(value).slice(0, 5) : "");

// 요일 목록 → "화~토 06:00". 3일 이상 연속이면 범위(~)로 줄인다.
export const formatSchedule = (sendDays = [], sendTime) => {
  const indexes = DAYS
    .map((day, index) => (sendDays.includes(day.value) ? index : -1))
    .filter((index) => index >= 0);

  let dayText;
  if (indexes.length === DAYS.length) {
    dayText = "매일";
  } else {
    const runs = [];
    indexes.forEach((index) => {
      const last = runs[runs.length - 1];
      if (last && last[last.length - 1] === index - 1) last.push(index);
      else runs.push([index]);
    });
    dayText = runs
      .map((run) =>
        run.length >= 3
          ? `${DAYS[run[0]].label}~${DAYS[run[run.length - 1]].label}`
          : run.map((index) => DAYS[index].label).join(", ")
      )
      .join(", ");
  }

  return [dayText || "-", toTimeInput(sendTime)].filter(Boolean).join(" ");
};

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

// 메시지 응답 → 생성·수정 요청 바디
export const toRequestBody = (message) => ({
  name: message.name,
  dataSource: message.dataSource,
  targets: toTargetRequests(message.targets),
  content: message.content,
  settings: message.settings ?? {},
  sendTime: toTimeInput(message.sendTime),
  sendDays: message.sendDays ?? [],
  enabled: message.enabled,
});
