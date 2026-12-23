import { apiFetch } from "../../../utils/api";

// 다른 작업자가 먼저 수정해 version 이 맞지 않을 때의 서버 에러 코드
export const VERSION_CONFLICT_CODE = "WEIGHING_TRANSACTION_CONFLICT";
// 거래처가 서로 다른 계근을 확인 없이 묶으려 할 때 등 상태 충돌
export const STATE_CONFLICT_CODE = "WEIGHING_TRANSACTION_STATE_CONFLICT";

// 공통 응답 처리 — 실패 시 서버 메시지와 status·code 를 담아 throw (409 버전 충돌 판별용)
const asJson = async (res) => {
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
  return res.json();
};

const BASE = "/api/weighing-transactions";
const TRADE_PLANS = "/api/trade-plans";

const send = async (path, method, body) =>
  asJson(
    await apiFetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  );

// ─── 조회 ─────────────────────────────────────────────────────────────────
const ownerCompanyQuery = (ownerCompany) =>
  ownerCompany ? `?${new URLSearchParams({ ownerCompany })}` : "";

export const fetchPaymentStatus = async (ownerCompany) =>
  asJson(await apiFetch(`${BASE}/payment-status/summary${ownerCompanyQuery(ownerCompany)}`));

export const fetchTradePlans = async (ownerCompany) =>
  asJson(await apiFetch(`${TRADE_PLANS}${ownerCompanyQuery(ownerCompany)}`));

// 거래 목록 (GET /api/weighing-transactions, page 1-기반) — 값이 없는 필터는 파라미터에서 제외
export const fetchTransactions = async ({
  dateFrom = "",
  dateTo = "",
  companyId = "",
  ownerCompany = "",
  tradeDirection = "",
  paymentStatus = "",
  hasWarning = "",
  sortOrder = "",
  page = 1,
  size = 20,
}) => {
  // MERGED 거래는 서버에서 항상 제외된다. hasWarning: 생략=전체, "true"=경고 있음, "false"=경고 없음
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);
  if (companyId) params.set("companyId", String(companyId));
  if (ownerCompany) params.set("ownerCompany", ownerCompany);
  if (tradeDirection) params.set("tradeDirection", tradeDirection);
  if (paymentStatus) params.set("paymentStatus", paymentStatus);
  if (hasWarning) params.set("hasWarning", hasWarning);
  // sortOrder: OLDEST(서버 기본, 거래일 오래된 순) | LATEST(최신순) — 같은 거래일은 ID 순
  if (sortOrder) params.set("sortOrder", sortOrder);
  return asJson(await apiFetch(`${BASE}?${params}`));
};

// 거래 상세 (포함 계근 또는 수기 품목 포함)
export const fetchTransactionDetail = async (transactionId) =>
  asJson(await apiFetch(`${BASE}/${transactionId}`));

export const fetchTransactionDocuments = async (transactionId, signal) =>
  asJson(await apiFetch(`${BASE}/${transactionId}/documents`, { signal, cache: "no-store" }));

export const attachTransactionDocument = (transactionId, category, fileId) =>
  send(`${BASE}/${transactionId}/documents`, "POST", { category, fileId });

export const fetchTransactionDocumentUrls = async (transactionId, fileId) =>
  asJson(await apiFetch(`${BASE}/${transactionId}/documents/${fileId}/urls`, { cache: "no-store" }));

// 거래 등록용 미배정 계근 (GET /api/weighing-transactions/unassigned-weighing-records, page 1-기반)
// 이미 거래에 배정됐거나 원본이 삭제된 계근은 서버에서 제외된다. counterpartyName 은 원본 거래처명 부분검색.
export const fetchUnassignedWeighingRecords = async ({
  dateFrom = "",
  dateTo = "",
  ownerCompany = "",
  tradeDirection = "",
  counterpartyName = "",
  vehicleNumber = "",
  page = 1,
  size = 50,
}) => {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);
  if (ownerCompany) params.set("ownerCompany", ownerCompany);
  if (tradeDirection) params.set("tradeDirection", tradeDirection);
  if (counterpartyName.trim()) params.set("counterpartyName", counterpartyName.trim());
  if (vehicleNumber.trim()) params.set("vehicleNumber", vehicleNumber.trim());
  return asJson(await apiFetch(`${BASE}/unassigned-weighing-records?${params}`));
};

// ─── 변경 — 모든 응답은 변경 후 WeighingTransactionDetailResponse ─────────
// 선택한 미배정 계근으로 거래 등록 { weighingRecordIds(1~1000), allowCounterpartyMismatch, memo }
// 자사·거래구분·통화가 같아야 하고, 거래처가 다르면 allowCounterpartyMismatch=true 가 필요하다.
export const createTransaction = (body) => send(BASE, "POST", body);

// 수기 거래 생성 { ownerCompany, companyId, counterpartyName, tradeDirection, transactionDate, currency, memo, items[] }
export const createManualTransaction = (body) => send(`${BASE}/manual`, "POST", body);

// 결제 완료 전 거래 헤더 수정 { companyId(필수), counterpartyName, tradeDirection, transactionDate, memo, version }
// 거래처·거래구분·거래일·비고를 모두 덮어쓰므로 바꾸지 않는 값도 현재 값을 그대로 보낸다.
// 계근 거래의 거래처를 바꾸면 소속 계근 매핑의 거래처도 서버에서 함께 수동 매핑으로 바뀐다.
// 거래구분 변경: 미결제(UNPAID)만 가능, UNKNOWN 으로 전환 불가, 계근 거래는 원본 계근 거래구분(UNKNOWN 제외)과 같아야 한다(아니면 409).
export const updateTransactionHeader = (transactionId, body) => send(`${BASE}/${transactionId}`, "PATCH", body);

// 계근 행 적용 단가·실제출고량 수정 { appliedUnitPrice, actualDeliveryWeightKg, version } — 두 값 모두 그대로 저장(null=지움)
export const updateWeighingRecord = (transactionId, mappingId, body) =>
  send(`${BASE}/${transactionId}/weighing-records/${mappingId}`, "PATCH", body);

// 수기 품목 수정 { vehicleNumber, itemId, itemName, netWeightKg, acceptedWeightKg, deductionWeightKg, appliedUnitPrice, actualDeliveryWeightKg, memo, version }
export const updateManualItem = (transactionId, manualItemId, body) =>
  send(`${BASE}/${transactionId}/manual-items/${manualItemId}`, "PATCH", body);

// 계근 거래처·품목 수동 매핑 (PATCH /api/weighing-mappings/{weighingRecordId}) { companyId, itemId }
// 경로 ID 는 계근 원본 weighingRecordId(mappingId 아님). 생략·null 항목은 기존 값 유지, 최소 하나 필요.
// 거래에 배정된 계근의 거래처는 이 API 로 바꿀 수 없다(거래 헤더 수정으로만 변경).
// 응답 transactionId/transactionVersion — 진행 중 거래의 계근이면 거래 버전이 오르므로 상세를 다시 받아야 한다.
export const mapWeighingRecord = (weighingRecordId, body) =>
  send(`/api/weighing-mappings/${weighingRecordId}`, "PATCH", body);

// 결제정보 수정 { paymentStatus, paymentAmount, version } — PAID 저장 시 서버에서 마감 처리
export const updateTransactionPayment = (transactionId, body) => send(`${BASE}/${transactionId}/payment`, "PATCH", body);

// 결제 완료 전(OPEN) 거래 삭제 { version, reason } → { transactionId, releasedWeighingRecordCount }
// 거래·합쳐진 거래·이력까지 완전히 지워지고 되돌릴 수 없다. 계근 거래의 계근은 미배정으로 돌아가며
// 적용 단가·실제출고량·정산 줄(반품 줄 포함)은 지워진다. 수기 거래는 품목도 함께 지워진다.
// 결제 완료·합쳐진 거래는 WEIGHING_TRANSACTION_STATE_CONFLICT, version 불일치는 WEIGHING_TRANSACTION_CONFLICT
export const deleteTransaction = (transactionId, body) => send(`${BASE}/${transactionId}`, "DELETE", body);

// 여러 진행 중 거래 합치기 { targetTransactionId, targetVersion, sources[], allowCounterpartyMismatch, reason } → 대상 거래 상세
export const mergeTransactions = (body) => send(`${BASE}/merge`, "POST", body);

// 계근 행 정산 줄 전체 교체 (PUT …/weighing-records/{mappingId}/settlement-lines) — 진행 중 매출 계근 거래만
// { version, lines: [{ lineType: SALE|RETURN, invoiceItemName, itemId, quantityKg, unitPrice, memo }] }
// 반품 줄(RETURN)은 invoiceItemName·unitPrice 를 비운다. lines: [] 이면 나누기 해제(반품 재고도 함께 사라짐)
// 응답은 거래 상세 전체(기존 계근 행 수정 API 와 같음). version 불일치 시 WEIGHING_TRANSACTION_CONFLICT
export const replaceSettlementLines = (transactionId, mappingId, body) =>
  send(`${BASE}/${transactionId}/weighing-records/${mappingId}/settlement-lines`, "PUT", body);

// 매입·매출 예정 메모 등록·수정 → CommonResponse<TradePlanResponse>
export const createTradePlan = (body) => send(TRADE_PLANS, "POST", body);

export const updateTradePlan = (planId, body) => send(`${TRADE_PLANS}/${planId}`, "PUT", body);

export const deleteTradePlan = async (planId) =>
  asJson(await apiFetch(`${TRADE_PLANS}/${planId}`, { method: "DELETE" }));
