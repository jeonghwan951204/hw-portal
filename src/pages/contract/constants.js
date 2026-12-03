// ─── 코드성 상수 ──────────────────────────────────────────────────────────────
export const PRICE_TYPES = ["가단가", "확정가", "정산가", "원가"];
export const TRADE_TYPES = ["수출", "내수"];
export const STATUS_FILTERS = ["전체", "진행중", "완료"];
export const PAGE_SIZE = 10;

// 소속회사 — 이 시스템을 사용하는 회사 (등록 시 선택)
export const OWNER_COMPANIES = [
  { value: "hojae", label: "호재" },
  { value: "woonam", label: "우남" },
];
// 목록 소속회사 필터 (전체 + 각 회사). "전체"는 필터 없음 의미
export const OWNER_FILTERS = [{ value: "전체", label: "전체" }, ...OWNER_COMPANIES];

// ownerCompany 코드값 → 표시명 (hojae → 호재)
export const ownerLabel = (value) =>
  OWNER_COMPANIES.find((o) => o.value === value)?.label ?? value ?? "-";

// 상태 배지 스타일 — enum 표시명(한글) 기준 (예정/진행중/완료/취소)
export const STATUS_STYLE = {
  예정: "bg-amber-50 text-amber-700 border-amber-200",
  진행중: "bg-blue-100 text-blue-700 border-blue-200",
  완료: "bg-slate-100 text-slate-500 border-slate-200",
  취소: "bg-rose-50 text-rose-600 border-rose-200",
};

export const PRICE_TYPE_STYLE = {
  가단가: "bg-amber-50 text-amber-700 border-amber-200",
  확정가: "bg-emerald-50 text-emerald-700 border-emerald-200",
  정산가: "bg-violet-50 text-violet-700 border-violet-200",
  원가: "bg-slate-100 text-slate-600 border-slate-200",
};

// ─── 표시 헬퍼 ────────────────────────────────────────────────────────────────
// yyyy-MM-dd → yyyy.MM.dd
// 결제상태 — 거래(weighing_transaction)의 결제상태. 거래관리 화면(pages/transaction/constants.js)과 같은 이름
export const PAYMENT_STATUS_LABELS = {
  UNPAID: "미결제",
  VAT_PAID: "부가세 결제",
  PAID: "결제 완료",
};

export const PAYMENT_STATUS_STYLE = {
  UNPAID: "bg-amber-50 text-amber-600 border-amber-200",
  VAT_PAID: "bg-sky-50 text-sky-600 border-sky-200",
  PAID: "bg-emerald-50 text-emerald-600 border-emerald-200",
};

export const formatDate = (iso) => (iso ? iso.replaceAll("-", ".") : "-");

// 현재 로컬 날짜를 date input 형식(yyyy-MM-dd)으로 반환한다.
export const getLocalDateString = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// 계약기간 카드 표기: yyyy.MM.dd – MM.dd
export const formatShortPeriod = (start, end) =>
  `${formatDate(start)} – ${end ? end.slice(5).replaceAll("-", ".") : "-"}`;

export const formatNumber = (value, digits = 0) =>
  value == null || value === ""
    ? "-"
    : Number(value).toLocaleString("ko-KR", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });

// 숫자 → 소수점 셋째자리 반올림한 둘째자리 입력 문자열 (예: 1385.126 → "1385.13"). 값이 없으면 ""
export const toRoundedInput = (value) => {
  if (value === "" || value == null || !Number.isFinite(Number(value))) return "";
  // EPSILON 보정으로 1.005 같은 값이 1.00 으로 내려가지 않게 한다
  return (Math.round((Number(value) + Number.EPSILON) * 100) / 100).toFixed(2);
};

// 원화 환산 — USD/ton 단가 × 환율 ÷ 1000 → 원/kg (소수점 절삭). 입력이 비면 null
export const toKrwPerKg = (unitPrice, exchange) => {
  if (unitPrice === "" || unitPrice == null || exchange === "" || exchange == null) return null;
  const value = (Number(unitPrice) * Number(exchange)) / 1000;
  if (!Number.isFinite(value)) return null;
  // 부동소수점 오차(예: 12150.9999…)로 1원 덜 절삭되지 않도록 반올림 후 절삭
  return Math.trunc(Number(value.toFixed(6)));
};

// 계약 거래 단가 표기 — 수출 USD/ton, 내수 원/kg로 고정
export const unitLabel = (contract) =>
  contract?.tradeType === "수출" || contract?.tradeType === "EXPORT" ? "USD/ton" : "원/kg";

// 계약 수량 표기 — API 응답값은 항상 ton
export const formatQuantity = (contract) => {
  const quantity = contract?.contractQuantity ?? contract?.quantity;
  if (quantity == null || quantity === "") return "-";
  const num = Number(quantity);
  if (Number.isNaN(num)) return "-";
  return `${num.toLocaleString("ko-KR", { maximumFractionDigits: 3 })} ton`;
};

// 확정가가 확정된 계약에서만 정산가를 노출한다 (서버 판단 값 기준)
export const isSettlementVisible = (contract) =>
  contract.prices.some((p) => p.type === "확정가" && p.confirmed);
