import { apiFetch } from "../../../utils/api";

const asJson = async (response) => {
  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    let code = null;
    try {
      const body = await response.clone().json();
      if (body?.message) message = body.message;
      code = body?.code ?? null;
    } catch {
      const text = await response.text().catch(() => "");
      if (text) message = text;
    }
    const error = new Error(message);
    error.code = code;
    throw error;
  }
  return response.json();
};

const TRADE_TYPE_LABELS = {
  PURCHASE: "매입",
  SALE: "매출",
};

const tradeTypeLabelOf = (value) => TRADE_TYPE_LABELS[value] ?? value ?? "-";
const timeOf = (value) => (value ? value.slice(11, 16) : "");

const mapWeighingRecord = (record) => ({
  id: record.weighingRecordId,
  type: tradeTypeLabelOf(record.tradeDirection ?? record.sourceTradeType),
  weighedAt: record.weighingDate,
  weighedTime: timeOf(record.secondWeighedAt ?? record.firstWeighedAt),
  companyName: record.sourceCounterpartyName ?? "",
  vehicleNumber: record.vehicleNumber ?? "",
  itemName: record.sourceItemName ?? "",
  firstWeight: record.firstWeightKg,
  secondWeight: record.secondWeightKg,
  netWeight: record.netWeightKg,
  receivedWeight: record.acceptedWeightKg ?? record.netWeightKg,
  unitPrice: record.unitPrice,
  amount: record.amount,
  currency: record.currency,
  priceUnit: record.priceUnit,
  carrierName: record.carrierName ?? "",
  weigherName: record.weigherName ?? "",
  memo: record.memo ?? "",
  sourceCompanyName: record.sourceCompanyName ?? "",
  ownerCompany: record.ownerCompany ?? "",
  sourceCode: record.sourceCode ?? "",
  externalId: record.externalId,
  dailySequence: record.dailySequence,
  firstWeighedAt: record.firstWeighedAt,
  secondWeighedAt: record.secondWeighedAt,
  deductionRate: record.deductionRatePercent,
  deductionWeight: record.deductionWeightKg,
  tickets: (record.tickets ?? []).filter((ticket) => ticket.downloadUrl),
});

export const fetchWeighings = async ({
  dateFrom = "",
  dateTo = "",
  counterpartyName = "",
  vehicleNumber = "",
  tradeDirection = "",
  ownerCompany = "",
  page = 1,
  size = 20,
}) => {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);
  if (counterpartyName.trim()) params.set("counterpartyName", counterpartyName.trim());
  if (vehicleNumber.trim()) params.set("vehicleNumber", vehicleNumber.trim());
  if (tradeDirection) params.set("tradeDirection", tradeDirection);
  if (ownerCompany) params.set("ownerCompany", ownerCompany);

  const response = await asJson(await apiFetch(`/api/weighing-records?${params}`));
  return {
    ...response,
    content: (response.content ?? []).map(mapWeighingRecord),
  };
};

// 엑셀 내보내기용 — 조회 조건에 맞는 계근 전체를 서버 최대 페이지 크기(200)로 나눠 받는다.
// 너무 많으면 브라우저에서 파일을 만들기 어려우므로 maxCount 를 넘으면 조건을 좁히도록 오류를 던진다.
const ALL_PAGE_SIZE = 200;
export const fetchAllWeighings = async (conditions, { maxCount = 10000 } = {}) => {
  const first = await fetchWeighings({ ...conditions, page: 1, size: ALL_PAGE_SIZE });
  const totalElements = first.totalElements ?? first.content.length;
  if (totalElements > maxCount) {
    throw new Error(`계근 ${totalElements.toLocaleString("ko-KR")}건은 한 번에 내려받을 수 없습니다. ${maxCount.toLocaleString("ko-KR")}건 이하가 되도록 기간이나 조건을 좁혀 주세요.`);
  }
  const records = new Map(first.content.map((record) => [record.id, record]));
  for (let page = 2; page <= (first.totalPages ?? 1); page += 1) {
    const response = await fetchWeighings({ ...conditions, page, size: ALL_PAGE_SIZE });
    // 받는 사이 새 계근이 동기화되면 페이지 경계가 밀려 같은 건이 다시 올 수 있다
    response.content.forEach((record) => records.set(record.id, record));
  }
  return [...records.values()];
};

// 계근표 PDF는 서버가 요청할 때마다 새로 만든다. 성공하면 PDF Blob, 실패하면 ErrorResponse 메시지로 오류를 던진다.
export const fetchWeighingSlip = async (weighingRecordId) => {
  const response = await apiFetch(`/api/weighing-records/${weighingRecordId}/slip`);
  if (!response.ok) await asJson(response);
  return response.blob();
};

const SYNC_REQUESTS_PATH = "/api/weighing-sync/sync-requests";

export const fetchWeighingSyncRequests = async (page, signal) => {
  const params = new URLSearchParams({ page: String(page), size: "10" });
  return asJson(await apiFetch(`${SYNC_REQUESTS_PATH}?${params}`, { signal }));
};

export const createWeighingSyncRequest = async (request) =>
  asJson(await apiFetch(SYNC_REQUESTS_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  }));

export const cancelWeighingSyncRequest = async (requestId) =>
  asJson(await apiFetch(`${SYNC_REQUESTS_PATH}/${requestId}/cancel`, { method: "POST" }));

export const retryWeighingSyncRequest = async (requestId) =>
  asJson(await apiFetch(`${SYNC_REQUESTS_PATH}/${requestId}/retry`, { method: "POST" }));
