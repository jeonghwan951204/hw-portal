// 품목별 기간 통계 → 엑셀(xlsx). 화면 PeriodTradeTable 에 보이는 행(접기·펼치기 상태 포함)을 같은 값으로 옮긴다.
// 화면은 한 칸에 수량과 건수, 평균 단가와 단가 없는 수량을 겹쳐 보여 주지만, 엑셀은 계산할 수 있게 각각 열로 나눈다.
import { createWorkbook, downloadWorkbook, numberFmt, quantityNumFmt } from "../../../utils/excel";
import { formatKoreanDate, ownerCompanyLabelOf } from "../constants";
import { periodRowView } from "./periodTradeRows";

const THIN = { style: "thin", color: { argb: "FFE2E8F0" } }; // slate-200
const BORDER = { top: THIN, left: THIN, bottom: THIN, right: THIN };
const fill = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const font = (options = {}) => ({ name: "맑은 고딕", size: 10, color: { argb: "FF334155" }, ...options });

const COLORS = {
  muted: "FF64748B",
  faint: "FF94A3B8",
  red: "FFDC2626",
  amber: "FFD97706",
  purchase: "FF2563EB", // blue-600
  sale: "FFE11D48", // rose-600
};

// 한 방향(매입·매출)의 열 — 화면 수량·평균 단가 칸을 4개 열로 나눈다
const TRADE_FIELDS = [
  { header: "수량(kg)", width: 14, value: (stat) => stat?.quantityKg, fmt: quantityNumFmt },
  { header: "건수", width: 7, value: (stat) => stat?.weighingCount, fmt: () => "#,##0" },
  { header: "평균 단가(원/kg)", width: 15, value: (stat) => stat?.averageUnitPrice, fmt: (value) => numberFmt(value, 2), bold: true },
  { header: "단가 없음(kg)", width: 13, value: (stat) => stat?.unpricedQuantityKg, fmt: quantityNumFmt, color: COLORS.amber },
];

const conditionText = ({ ownerCompany, companyName, itemNames }) => {
  const parts = [`자사: ${ownerCompany ? ownerCompanyLabelOf(ownerCompany) : "전체"}`];
  parts.push(`거래처: ${companyName || "전체"}`);
  parts.push(`품목: ${itemNames.length ? itemNames.join(", ") : "전체"}`);
  return parts.join(" · ");
};

export const periodTradeFileName = ({ dateFrom, dateTo, ownerCompany, companyName }) =>
  [
    "기간통계",
    dateFrom,
    dateTo,
    ownerCompany ? ownerCompanyLabelOf(ownerCompany) : "전체",
    ...(companyName ? [companyName] : []),
  ].join("_") + ".xlsx";

export const exportPeriodTradeExcel = async ({
  dateFrom,
  dateTo,
  ownerCompany,
  companyName,
  itemNames,
  rows,
  parentIds,
  ownExactIds,
  collapsedIds,
  totalPurchase,
  totalSale,
  totalStock,
  showStock,
}) => {
  const stockCol = showStock ? 2 : null;
  const purchaseStart = showStock ? 3 : 2;
  const saleStart = purchaseStart + TRADE_FIELDS.length;
  const lastCol = saleStart + TRADE_FIELDS.length - 1;

  const workbook = await createWorkbook();
  const ws = workbook.addWorksheet("기간 통계", {
    views: [{ state: "frozen", xSplit: 1, ySplit: 5 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws.columns = [
    { width: 30 },
    ...(showStock ? [{ width: 15 }] : []),
    ...TRADE_FIELDS.map((field) => ({ width: field.width })),
    ...TRADE_FIELDS.map((field) => ({ width: field.width })),
  ];

  // 1~3행: 제목, 기간, 조회 조건
  ws.mergeCells(1, 1, 1, lastCol);
  ws.getCell(1, 1).value = "품목별 기간 통계";
  ws.getCell(1, 1).font = font({ size: 16, bold: true, color: { argb: "FF1E293B" } });
  ws.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 30;

  ws.mergeCells(2, 1, 2, lastCol);
  ws.getCell(2, 1).value = `${formatKoreanDate(dateFrom)} ~ ${formatKoreanDate(dateTo)}`;
  ws.getCell(2, 1).font = font({ bold: true, color: { argb: COLORS.muted } });
  ws.getCell(2, 1).alignment = { horizontal: "center" };

  ws.mergeCells(3, 1, 3, lastCol);
  ws.getCell(3, 1).value = conditionText({ ownerCompany, companyName, itemNames });
  ws.getCell(3, 1).font = font({ color: { argb: COLORS.muted } });

  // 4~5행: 2단 머리글
  const headerFont = font({ bold: true, color: { argb: "FF475569" } });
  const setHeader = (row, col, value, extra = {}) => {
    const cell = ws.getCell(row, col);
    cell.value = value;
    cell.font = { ...headerFont, ...extra };
    cell.fill = fill("FFF1F5F9");
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  };
  ws.mergeCells(4, 1, 5, 1);
  setHeader(4, 1, "품목");
  if (showStock) {
    ws.mergeCells(4, stockCol, 5, stockCol);
    setHeader(4, stockCol, "기초 재고(kg)");
  }
  [
    [purchaseStart, "매입 (입고)", COLORS.purchase],
    [saleStart, "매출 (출고)", COLORS.sale],
  ].forEach(([start, label, color]) => {
    ws.mergeCells(4, start, 4, start + TRADE_FIELDS.length - 1);
    setHeader(4, start, label, { color: { argb: color } });
    TRADE_FIELDS.forEach((field, index) => setHeader(5, start + index, field.header));
  });
  ws.getRow(4).height = 20;
  ws.getRow(5).height = 20;

  let rowIndex = 5;

  // 값이 0이거나 없으면 빈칸(화면 '-')
  const setNumber = (cell, value, fmt, extraFont = {}) => {
    if (value == null || Number(value) === 0) return;
    const number = Number(value);
    cell.value = number;
    cell.numFmt = fmt(number);
    cell.font = font(number < 0 ? { ...extraFont, bold: true, color: { argb: COLORS.red } } : extraFont);
  };

  const writeTradeCells = (excelRow, start, stat, rowFont) => {
    // 수량이 없으면 화면처럼 평균 단가 등도 비운다
    if (Number(stat?.quantityKg ?? 0) === 0) return;
    TRADE_FIELDS.forEach((field, index) => {
      const extra = { ...rowFont, ...(field.bold ? { bold: true } : {}), ...(field.color ? { color: { argb: field.color } } : {}) };
      setNumber(excelRow.getCell(start + index), field.value(stat), field.fmt, extra);
    });
  };

  const finishRow = (excelRow, rowFill) => {
    for (let col = 1; col <= lastCol; col += 1) {
      const cell = excelRow.getCell(col);
      cell.border = BORDER;
      if (col > 1) cell.alignment = { horizontal: "right", vertical: "middle" };
      if (rowFill) cell.fill = rowFill;
    }
  };

  rows.forEach((row) => {
    const view = periodRowView(row, { parentIds, collapsedIds, ownExactIds, showStock });
    rowIndex += 1;
    const excelRow = ws.getRow(rowIndex);
    excelRow.height = 18;

    // 품목명은 깊이만큼 들여쓰고, 하위 포함 값이면 흐린 글씨로 표시한다
    const nameCell = excelRow.getCell(1);
    const nameFont = font(row.depth === 0 ? { bold: true, color: { argb: "FF1E293B" } } : {});
    nameCell.value = view.includesSubItems
      ? { richText: [{ text: row.itemName, font: nameFont }, { text: " 하위 포함", font: font({ size: 8, color: { argb: COLORS.muted } }) }] }
      : row.itemName;
    nameCell.font = nameFont;
    nameCell.alignment = { horizontal: "left", vertical: "middle", indent: row.depth * 2 };

    if (showStock) setNumber(excelRow.getCell(stockCol), view.stock?.openingKg, quantityNumFmt, { bold: true });
    writeTradeCells(excelRow, purchaseStart, view.purchase);
    writeTradeCells(excelRow, saleStart, view.sale);
    finishRow(excelRow);
  });

  // 합계 행
  rowIndex += 1;
  const totalRow = ws.getRow(rowIndex);
  totalRow.height = 20;
  totalRow.getCell(1).value = "합계";
  totalRow.getCell(1).font = font({ bold: true });
  if (showStock) setNumber(totalRow.getCell(stockCol), totalStock?.openingKg, quantityNumFmt, { bold: true });
  writeTradeCells(totalRow, purchaseStart, totalPurchase, { bold: true });
  writeTradeCells(totalRow, saleStart, totalSale, { bold: true });
  finishRow(totalRow, fill("FFF8FAFC"));

  // 총 금액 행 — 방향별 4칸을 합쳐 금액을 쓴다. 금액에서 빠진 단가 없는 수량은 바로 위 합계 행의 '단가 없음' 열에 있다
  rowIndex += 1;
  const amountRow = ws.getRow(rowIndex);
  amountRow.height = 20;
  amountRow.getCell(1).value = "총 금액";
  amountRow.getCell(1).font = font({ bold: true });
  finishRow(amountRow, fill("FFF8FAFC"));
  [
    [purchaseStart, totalPurchase],
    [saleStart, totalSale],
  ].forEach(([start, stat]) => {
    ws.mergeCells(rowIndex, start, rowIndex, start + TRADE_FIELDS.length - 1);
    const cell = ws.getCell(rowIndex, start);
    if (stat?.amount != null) {
      cell.value = Number(stat.amount);
      cell.numFmt = '#,##0" 원"';
      cell.font = font({ bold: true });
    }
  });

  // 표 아래 안내 — 화면 설명과 같은 기준
  const notes = [
    "원본 계근데이터의 실중량 기준입니다. 펼친 상위 품목 행은 그 품목으로 직접 계근된 값만, '하위 포함' 행은 하위 품목을 포함한 합계입니다.",
    "평균 단가는 단가가 있는 계근의 가중 평균(원/kg)이며 매입은 인수량으로 가중합니다. 총 금액은 단가가 있는 계근의 금액 합계입니다.",
    showStock
      ? "기초 재고는 시작일 전날 끝 기준 재고입니다(재고 현황과 같은 기준)."
      : "재고는 거래처별로 나뉘지 않아 거래처를 고르면 기초 재고를 표시하지 않습니다.",
  ];
  rowIndex += 1;
  notes.forEach((text) => {
    rowIndex += 1;
    ws.mergeCells(rowIndex, 1, rowIndex, lastCol);
    ws.getCell(rowIndex, 1).value = `※ ${text}`;
    ws.getCell(rowIndex, 1).font = font({ size: 9, color: { argb: COLORS.faint } });
  });

  await downloadWorkbook(workbook, periodTradeFileName({ dateFrom, dateTo, ownerCompany, companyName }));
};
