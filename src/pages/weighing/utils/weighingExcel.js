// 계근 조회 → 엑셀(xlsx). 목록 열에 상세정보(계량 시각, 인수량, 감량)를 더해 한 행에 한 계근을 쓴다.
import { createWorkbook, downloadWorkbook, numberFmt, quantityNumFmt } from "../../../utils/excel";
import { formatDate, ownerCompanyLabelOf } from "../constants";

const THIN = { style: "thin", color: { argb: "FFE2E8F0" } }; // slate-200
const BORDER = { top: THIN, left: THIN, bottom: THIN, right: THIN };
const fill = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const font = (options = {}) => ({ name: "맑은 고딕", size: 10, color: { argb: "FF334155" }, ...options });

const currencyLabelOf = (currency) => ({ KRW: "원", USD: "USD" })[currency] ?? currency ?? "원";
const unitLabelOf = (unit) => ({ KG: "kg", TON: "ton" })[unit] ?? unit?.toLowerCase() ?? "kg";
// 엑셀 서식 문자열 안의 단위 글자는 따옴표로 감싼다
const withSuffix = (value, digits, suffix) => `${numberFmt(value, digits)}"${suffix}"`;
// 계량 시각은 서버가 LocalTime("10:31:00")으로 준다 → "10:31"
const timeText = (value) => (value ? String(value).slice(0, 5) : "");

// type: text(문자) | weight(kg) | number(직접 서식)
const COLUMNS = [
  { header: "구분", width: 7, align: "center", value: (w) => w.type },
  { header: "회사구분", width: 9, align: "center", value: (w) => ownerCompanyLabelOf(w.ownerCompany) },
  { header: "계량일자", width: 12, align: "center", value: (w) => (w.weighedAt ? formatDate(w.weighedAt) : "") },
  { header: "거래처", width: 22, value: (w) => w.companyName },
  { header: "품목", width: 14, value: (w) => w.itemName },
  { header: "차량번호", width: 13, value: (w) => w.vehicleNumber },
  { header: "1차 계량", width: 10, align: "center", value: (w) => timeText(w.firstWeighedAt) },
  { header: "1차 중량(kg)", width: 13, type: "weight", value: (w) => w.firstWeight },
  { header: "2차 계량", width: 10, align: "center", value: (w) => timeText(w.secondWeighedAt) },
  { header: "2차 중량(kg)", width: 13, type: "weight", value: (w) => w.secondWeight },
  { header: "실중량(kg)", width: 13, type: "weight", value: (w) => w.netWeight, total: true },
  { header: "인수량(kg)", width: 13, type: "weight", value: (w) => w.receivedWeight, total: true },
  { header: "감량률(%)", width: 10, type: "number", value: (w) => w.deductionRate, fmt: (v) => numberFmt(v, 3) },
  { header: "감량중량(kg)", width: 13, type: "weight", value: (w) => w.deductionWeight, total: true },
  {
    header: "단가",
    width: 14,
    type: "number",
    value: (w) => w.unitPrice,
    fmt: (v, w) => withSuffix(v, 2, `${currencyLabelOf(w.currency)}/${unitLabelOf(w.priceUnit)}`),
  },
  {
    header: "금액",
    width: 16,
    type: "number",
    value: (w) => w.amount,
    fmt: (v, w) => withSuffix(v, 2, currencyLabelOf(w.currency)),
    bold: true,
    total: true,
  },
];

const conditionText = ({ tradeDirectionLabel, ownerCompany, companyName, vehicleNumber }) =>
  [
    `구분: ${tradeDirectionLabel || "전체"}`,
    `회사구분: ${ownerCompany ? ownerCompanyLabelOf(ownerCompany) : "전체"}`,
    ...(companyName.trim() ? [`거래처 검색: ${companyName.trim()}`] : []),
    ...(vehicleNumber.trim() ? [`차량번호 검색: ${vehicleNumber.trim()}`] : []),
  ].join(" · ");

export const weighingFileName = ({ startDate, endDate }) =>
  `계근조회_${startDate}${endDate && endDate !== startDate ? `_${endDate}` : ""}.xlsx`;

export const exportWeighingExcel = async ({ weighings, startDate, endDate, ...conditions }) => {
  const lastCol = COLUMNS.length;
  const workbook = await createWorkbook();
  const ws = workbook.addWorksheet("계근 조회", {
    views: [{ state: "frozen", ySplit: 4 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws.columns = COLUMNS.map((column) => ({ width: column.width }));

  // 1~3행: 제목, 기간, 조회 조건
  ws.mergeCells(1, 1, 1, lastCol);
  ws.getCell(1, 1).value = "계근 조회";
  ws.getCell(1, 1).font = font({ size: 16, bold: true, color: { argb: "FF1E293B" } });
  ws.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 30;

  ws.mergeCells(2, 1, 2, lastCol);
  ws.getCell(2, 1).value = `계량일 ${formatDate(startDate)} ~ ${formatDate(endDate)} · ${weighings.length.toLocaleString("ko-KR")}건`;
  ws.getCell(2, 1).font = font({ bold: true, color: { argb: "FF64748B" } });
  ws.getCell(2, 1).alignment = { horizontal: "center" };

  ws.mergeCells(3, 1, 3, lastCol);
  ws.getCell(3, 1).value = conditionText(conditions);
  ws.getCell(3, 1).font = font({ color: { argb: "FF64748B" } });

  // 4행: 머리글 + 자동 필터
  const header = ws.getRow(4);
  header.height = 22;
  COLUMNS.forEach((column, index) => {
    const cell = header.getCell(index + 1);
    cell.value = column.header;
    cell.font = font({ bold: true, color: { argb: "FF475569" } });
    cell.fill = fill("FFF1F5F9");
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = BORDER;
  });
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: lastCol } };

  let rowIndex = 4;
  weighings.forEach((weighing) => {
    rowIndex += 1;
    const row = ws.getRow(rowIndex);
    COLUMNS.forEach((column, index) => {
      const cell = row.getCell(index + 1);
      const value = column.value(weighing);
      if (column.type === "weight" || column.type === "number") {
        if (value != null && value !== "") {
          const number = Number(value);
          cell.value = number;
          cell.numFmt = column.type === "weight" ? quantityNumFmt(number) : column.fmt(number, weighing);
        }
        cell.alignment = { horizontal: "right", vertical: "middle" };
      } else {
        cell.value = value || "";
        cell.alignment = { horizontal: column.align ?? "left", vertical: "middle" };
      }
      cell.font = font({
        ...(column.bold ? { bold: true } : {}),
        ...(index === 0 && weighing.type === "매출" ? { color: { argb: "FF7C3AED" } } : {}),
        ...(index === 0 && weighing.type === "매입" ? { color: { argb: "FF2563EB" } } : {}),
      });
      cell.border = BORDER;
    });
  });

  // 합계 행 — 중량 합계. 금액은 통화가 하나일 때만 더한다
  rowIndex += 1;
  const totalRow = ws.getRow(rowIndex);
  totalRow.height = 20;
  const currencies = new Set(weighings.filter((w) => w.amount != null).map((w) => w.currency ?? "KRW"));
  COLUMNS.forEach((column, index) => {
    const cell = totalRow.getCell(index + 1);
    cell.fill = fill("FFF8FAFC");
    cell.border = BORDER;
    cell.font = font({ bold: true });
    if (index === 0) {
      cell.value = "합계";
      cell.alignment = { horizontal: "center", vertical: "middle" };
      return;
    }
    if (!column.total) return;
    if (column.header === "금액" && currencies.size > 1) return;
    const sum = weighings.reduce((total, w) => total + Number(column.value(w) ?? 0), 0);
    const rounded = Math.round(sum * 10000) / 10000;
    cell.value = rounded;
    cell.numFmt =
      column.type === "weight"
        ? quantityNumFmt(rounded)
        : withSuffix(rounded, 2, currencyLabelOf([...currencies][0] ?? "KRW"));
    cell.alignment = { horizontal: "right", vertical: "middle" };
  });

  await downloadWorkbook(workbook, weighingFileName({ startDate, endDate }));
};
