import { formatNumber, formatWeight, OWNER_COMPANY_OPTIONS } from "../weighing/constants";

export {
  formatDate,
  formatNumber,
  formatWeight,
  getLocalDateString,
  ownerCompanyLabelOf,
  OWNER_COMPANY_OPTIONS,
} from "../weighing/constants";

export const TRANSACTION_PAGE_SIZE = 20;
// 계근 선택 등록은 한 화면에서 많이 고를 수 있도록 크게 받는다
export const UNASSIGNED_PAGE_SIZE = 50;

// 수기 거래 등록에서는 자사를 반드시 골라야 하므로 '전체'를 뺀다.
export const OWNER_COMPANY_CHOICES = OWNER_COMPANY_OPTIONS.filter((option) => option.value);

// ─── 코드 ↔ 화면 문구 ─────────────────────────────────────────────────────
export const ORIGIN_LABELS = { WEIGHING: "계근", MANUAL: "수기" };

export const TRADE_DIRECTION_LABELS = {
  PURCHASE: "입고",
  SALE: "출고",
  UNKNOWN: "구분 확인 필요",
};

export const PAYMENT_STATUS_LABELS = {
  UNPAID: "미결제",
  VAT_PAID: "부가세 결제",
  PAID: "결제 완료",
};

export const TRANSACTION_STATUS_LABELS = {
  OPEN: "진행 중",
  CLOSED: "마감",
  MERGED: "합쳐짐",
};

export const labelOf = (labels, value) => labels[value] ?? value ?? "-";

const withAll = (labels) => [
  { value: "", label: "전체" },
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
];

// ─── 검색 필터 옵션 ───────────────────────────────────────────────────────
export const TRADE_DIRECTION_OPTIONS = withAll(TRADE_DIRECTION_LABELS);
export const PAYMENT_STATUS_OPTIONS = withAll(PAYMENT_STATUS_LABELS);
// 거래 목록 정렬 — 서버 기본값은 OLDEST
export const SORT_ORDER_OPTIONS = [
  { value: "OLDEST", label: "오래된 순" },
  { value: "LATEST", label: "최신순" },
];
// 미배정 계근 검색은 입고·출고만 지원한다(UNKNOWN 검색 불가)
export const RECORD_TRADE_DIRECTION_OPTIONS = [
  { value: "", label: "전체" },
  { value: "PURCHASE", label: "입고" },
  { value: "SALE", label: "출고" },
];
// 경고 = 거래처·품목 미매핑, 적용 단가 누락, 묶음 경고, 거래구분 UNKNOWN, 포함 계근 원본 삭제 중 하나 이상
export const WARNING_OPTIONS = [
  { value: "", label: "전체" },
  { value: "true", label: "경고 있음" },
  { value: "false", label: "경고 없음" },
];

// 수기 거래는 입고·출고만 허용한다(서버도 UNKNOWN 거절).
export const MANUAL_TRADE_DIRECTION_OPTIONS = [
  { value: "PURCHASE", label: "입고" },
  { value: "SALE", label: "출고" },
];

export const CURRENCY_OPTIONS = [
  { value: "KRW", label: "KRW (원)" },
  { value: "USD", label: "USD" },
];

// ─── 표시 포맷 ────────────────────────────────────────────────────────────
const currencySuffixOf = (currency) => ({ KRW: "원", USD: " USD" })[currency] ?? (currency ? ` ${currency}` : "원");

export const formatMoney = (value, currency) =>
  value == null ? "-" : `${formatNumber(value)}${currencySuffixOf(currency)}`;

// 원화 kg당 단가는 화면에서 소수점 아래를 버리고 정수로만 보여 준다(저장값·금액 계산은 그대로).
// 계약 거래에서 넣은 실단가(원화 입금액÷수량)처럼 소수가 있는 단가도 정수로 보인다.
export const formatUnitPriceNumber = (value) =>
  value == null || value === "" ? "-" : formatNumber(Math.trunc(Number(value)));

export const formatKgPrice = (value, currency) => {
  if (value == null) return "미입력";
  const isKrw = currency == null || currency === "KRW";
  return `${isKrw ? formatUnitPriceNumber(value) : formatNumber(value, 2)}${currencySuffixOf(currency)}/kg`;
};

// ─── 숫자 입력 ────────────────────────────────────────────────────────────
// 입력 문자열 → 숫자 또는 null. 빈 값은 null(=값 지움)로 본다.
export const toNumberOrNull = (value) => {
  if (value === "" || value == null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

// 서버 숫자 → 입력 문자열
export const toInputValue = (value) => (value == null ? "" : String(value));

// 행 최종 표시금액 — 실제금액이 있으면 실제금액, 없으면 예상금액
export const displayAmountOf = ({ estimatedAmount, actualAmount }) => actualAmount ?? estimatedAmount ?? null;

// null 이 하나라도 있으면 합계를 신뢰할 수 없으므로 null 이 아닌 값만 더하고 누락 여부를 함께 돌려준다.
export const sumWithMissing = (values) => ({
  total: values.reduce((sum, value) => sum + (value ?? 0), 0),
  missing: values.some((value) => value == null),
});

// 품목별 총 중량(인수량) — 내부 품목 ID(미매핑은 원본 품목명) 기준으로 묶는다.
// 인수량이 없는 항목은 합계에서 빠지므로 missing 으로 표시한다. → [{ key, itemName, mapped, count, total, missing }]
export const sumAcceptedWeightByItem = (rows) => {
  const groups = new Map();
  rows.forEach((row) => {
    const key = row.itemId != null ? `id:${row.itemId}` : `name:${(row.itemName ?? "").trim()}`;
    const group = groups.get(key) ?? { key, itemName: row.itemName, mapped: row.itemId != null, values: [] };
    group.values.push(row.acceptedWeightKg);
    groups.set(key, group);
  });
  return [...groups.values()].map(({ values, ...group }) => ({ ...group, count: values.length, ...sumWithMissing(values) }));
};

// ─── 계근 정렬 ────────────────────────────────────────────────────────────
const compareText = (a, b) => String(a ?? "").localeCompare(String(b ?? ""));

// 계량일자 → 이차시간 → 일차시간 → 계근 ID 순으로 안정 정렬
// (일자별 순번은 응답에 없어 서버 정렬 순서를 그대로 보조 기준으로 쓴다)
export const sortWeighingRecords = (records) =>
  records
    .map((record, index) => ({ record, index }))
    .sort((a, b) =>
      compareText(a.record.weighingDate, b.record.weighingDate) ||
      compareText(a.record.secondWeighedAt, b.record.secondWeighedAt) ||
      compareText(a.record.firstWeighedAt, b.record.firstWeighedAt) ||
      a.index - b.index ||
      a.record.weighingRecordId - b.record.weighingRecordId
    )
    .map(({ record }) => record);

// ─── 수기 품목 폼 ─────────────────────────────────────────────────────────
export const createEmptyManualItem = () => ({
  vehicleNumber: "",
  itemId: null,
  itemName: "",
  netWeightKg: "",
  acceptedWeightKg: "",
  deductionWeightKg: "",
  appliedUnitPrice: "",
  actualDeliveryWeightKg: "",
  memo: "",
});

// 폼 값 → ManualTransactionItemRequest
export const manualItemToRequest = (form, tradeDirection) => ({
  vehicleNumber: form.vehicleNumber.trim() || null,
  itemId: form.itemId ?? null,
  itemName: form.itemName.trim(),
  netWeightKg: toNumberOrNull(form.netWeightKg),
  acceptedWeightKg: toNumberOrNull(form.acceptedWeightKg),
  deductionWeightKg: toNumberOrNull(form.deductionWeightKg),
  appliedUnitPrice: toNumberOrNull(form.appliedUnitPrice),
  actualDeliveryWeightKg: tradeDirection === "SALE" ? toNumberOrNull(form.actualDeliveryWeightKg) : null,
  memo: form.memo.trim() || null,
});

// 수기 품목 빠른 검증 — 오류 문구 또는 빈 문자열
export const validateManualItem = (form) => {
  if (!form.itemName.trim()) return "품목명을 입력하세요.";
  if (form.netWeightKg === "") return "실중량을 입력하세요.";
  const numbers = [form.netWeightKg, form.acceptedWeightKg, form.deductionWeightKg, form.appliedUnitPrice, form.actualDeliveryWeightKg];
  if (numbers.some((value) => value !== "" && !(Number(value) >= 0))) return "중량과 단가는 0 이상이어야 합니다.";
  return "";
};

// ─── 정산 줄(품목 나누기·반품) ────────────────────────────────────────────
// 매출 줄(SALE): 계산서 한 줄. 금액에만 반영된다.
// 반품 줄(RETURN): 거래처에서 돌아온 수량. 금액에 넣지 않고 재고에 다시 더해진다(계근 일시 기준).
export const SETTLEMENT_LINE_TYPES = { SALE: "SALE", RETURN: "RETURN" };
export const SETTLEMENT_LINE_TYPE_LABELS = { SALE: "매출", RETURN: "반품" };
// 서버가 거절하는 최대 줄 수
export const SETTLEMENT_MAX_LINES = 50;

// lineType 을 생략하면 매출 줄이다
export const isReturnLine = (line) => line.lineType === SETTLEMENT_LINE_TYPES.RETURN;

// 매출 줄 1줄 금액 — 수량·단가가 모두 있어야 계산한다(입력 중 미리보기, 저장 후에는 서버 값을 쓴다)
export const settlementLineAmountOf = (quantityKg, unitPrice) =>
  quantityKg == null || unitPrice == null ? null : Math.round(quantityKg * unitPrice);

// 정산 합계 — lines: [{ lineType, quantityKg, amount }] (숫자 또는 null)
// 차이 = (매출 수량 + 반품 수량) − 실중량. 반품까지 넣으면 계근 오차만 남는다.
export const settlementSummaryOf = (lines, netWeightKg) => {
  const saleLines = lines.filter((line) => !isReturnLine(line));
  const returnLines = lines.filter(isReturnLine);
  const saleQuantityKg = saleLines.reduce((sum, line) => sum + (line.quantityKg ?? 0), 0);
  const saleAmount = saleLines.reduce((sum, line) => sum + (line.amount ?? 0), 0);
  const returnedWeightKg = returnLines.reduce((sum, line) => sum + (line.quantityKg ?? 0), 0);
  const diffKg = netWeightKg == null ? null : saleQuantityKg + returnedWeightKg - netWeightKg;
  return { saleQuantityKg, saleAmount, returnedWeightKg, diffKg, diffPercent: diffPercentOf(diffKg, netWeightKg) };
};

export const diffPercentOf = (diffKg, netWeightKg) => (diffKg == null || !netWeightKg ? null : (diffKg / netWeightKg) * 100);

// 차이 표시 — "−383 kg (−3.7%)", 차이가 없으면 "0 kg (0.0%)"
export const formatSettlementDiff = (diffKg, diffPercent) => {
  if (diffKg == null) return "-";
  const sign = diffKg > 0 ? "+" : diffKg < 0 ? "−" : "";
  const percent = diffPercent == null ? "" : ` (${sign}${Math.abs(diffPercent).toFixed(1)}%)`;
  return `${sign}${formatWeight(Math.abs(diffKg))}${percent}`;
};

// 차이 색 — 차이가 없으면 회색, 실중량보다 적으면 주황, 많으면 빨강
export const settlementDiffToneOf = (diffKg) =>
  diffKg == null || diffKg === 0 ? "text-slate-500" : diffKg > 0 ? "text-red-600" : "text-amber-600";

// 거래 삭제 응답 { transactionId, releasedWeighingRecordCount } → 완료 안내 문구
export const deletedMessageOf = ({ transactionId, releasedWeighingRecordCount }) =>
  `거래 #${transactionId}을(를) 삭제했습니다.${
    releasedWeighingRecordCount > 0 ? ` 계근 ${releasedWeighingRecordCount}건이 미배정 계근으로 돌아갔습니다.` : ""
  }`;
