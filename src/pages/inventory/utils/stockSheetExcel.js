// 재고 현황표 → 엑셀(xlsx). 화면 StockSheet 와 같은 표(buildStockSheet 결과)를 같은 모양으로 옮긴다.
import { createWorkbook, downloadWorkbook, quantityNumFmt } from "../../../utils/excel";
import { addDays, formatDate, formatKg, formatKoreanDate, ownerCompanyLabelOf } from "../constants";

const BORDER_COLOR = { argb: "FFE2E8F0" }; // slate-200
const THIN = { style: "thin", color: BORDER_COLOR };
const BORDER = { top: THIN, left: THIN, bottom: THIN, right: THIN };
const fill = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

const FILLS = {
  header: fill("FFF1F5F9"), // slate-100
  label: fill("FFF8FAFC"), // slate-50
  total: fill("FFF1F5F9"),
  closing: fill("FFEFF6FF"), // blue-50
  difference: fill("FFFFFBEB"), // amber-50
};
const COLORS = {
  text: "FF334155", // slate-700
  muted: "FF64748B", // slate-500
  faint: "FF94A3B8", // slate-400
  red: "FFDC2626",
  blue: "FF1D4ED8",
  amber: "FFB45309",
};

const font = (options = {}) => ({ name: "맑은 고딕", size: 10, color: { argb: COLORS.text }, ...options });

// 화면 MappedName 처럼 이름이 없으면 빈 라벨, 미매핑이면 표시를 붙인다
const nameText = (name, mapped, emptyLabel) => (!name ? emptyLabel : mapped ? name : `${name} (미매핑)`);

export const stockSheetFileName = ({ asOfDate, ownerCompany }) =>
  `재고현황_${asOfDate}_${ownerCompany ? ownerCompanyLabelOf(ownerCompany) : "전체"}.xlsx`;

export const exportStockSheetExcel = async ({ sheet, asOfDate, ownerCompany, movementsTruncated, excludeMovements }) => {
  const { columns } = sheet;
  const lastCol = columns.length + 4; // 구분, 거래처, 품목들, 합계, 비고
  const totalCol = columns.length + 3;
  const noteCol = lastCol;

  const workbook = await createWorkbook();
  const ws = workbook.addWorksheet("재고 현황", {
    views: [{ state: "frozen", xSplit: 2, ySplit: 3 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws.columns = [
    { width: 12 },
    { width: 28 },
    ...columns.map(() => ({ width: 13 })),
    { width: 14 },
    { width: 26 },
  ];

  // 1행: 제목
  ws.mergeCells(1, 1, 1, lastCol);
  const title = ws.getCell(1, 1);
  title.value = `${formatKoreanDate(asOfDate)} 재고 현황`;
  title.font = font({ size: 16, bold: true, color: { argb: "FF1E293B" } });
  title.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 32;

  // 2행: 자사 / 단위
  const condition = [`자사: ${ownerCompany ? ownerCompanyLabelOf(ownerCompany) : "전체"}`];
  if (excludeMovements) condition.push("보정 내역 제외");
  ws.mergeCells(2, 1, 2, 2);
  ws.getCell(2, 1).value = condition.join(" · ");
  ws.getCell(2, 1).font = font({ bold: true, color: { argb: COLORS.muted } });
  ws.getCell(2, lastCol).value = "단위: kg";
  ws.getCell(2, lastCol).font = font({ color: { argb: COLORS.muted } });
  ws.getCell(2, lastCol).alignment = { horizontal: "right" };

  // 3행: 머리글
  const header = ws.getRow(3);
  ["구분", "거래처", ...columns.map((column) => column.itemName), "합계", "비고"].forEach((text, index) => {
    const cell = header.getCell(index + 1);
    cell.value = text;
    cell.font = font({ bold: true, color: { argb: "FF475569" } });
    cell.fill = index + 1 === totalCol ? fill("FFE2E8F0") : FILLS.header;
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });
  header.height = 22;

  let rowIndex = 3;

  // 한 행을 채운다. 값이 0이면 showZero 가 아닐 때 빈칸(화면 formatKgOrBlank 와 같음)
  const addRow = ({ label, sub, row, showZero = false, note = "", style = {} }) => {
    rowIndex += 1;
    const excelRow = ws.getRow(rowIndex);
    excelRow.height = 20;
    if (label != null) excelRow.getCell(1).value = label;
    if (sub != null) excelRow.getCell(2).value = sub;

    const setValue = (cell, value, extraFont = {}) => {
      const number = Number(value ?? 0);
      if (number === 0 && !showZero) return;
      cell.value = number;
      cell.numFmt = quantityNumFmt(number);
      if (number < 0) cell.font = font({ ...extraFont, bold: true, color: { argb: COLORS.red } });
    };
    columns.forEach((column, index) => setValue(excelRow.getCell(index + 3), row.values[column.itemId], style.font));
    setValue(excelRow.getCell(totalCol), row.total, { bold: true });
    if (note) excelRow.getCell(noteCol).value = note;

    for (let col = 1; col <= lastCol; col += 1) {
      const cell = excelRow.getCell(col);
      const isNumber = col >= 3 && col <= totalCol;
      const negative = isNumber && typeof cell.value === "number" && cell.value < 0;
      if (!negative) {
        cell.font = font({
          ...(col === 1 ? { bold: true, color: { argb: "FF475569" } } : {}),
          ...(col === totalCol ? { bold: true } : {}),
          ...style.font,
          ...(col === 1 && style.labelFont),
          ...(col === 2 && style.subFont),
          ...(col === noteCol && style.noteFont),
        });
      }
      cell.alignment = isNumber
        ? { horizontal: "right", vertical: "middle" }
        : { horizontal: col === 1 ? "center" : "left", vertical: "middle", wrapText: col === noteCol };
      const rowFill = style.fill ?? (col === 1 ? FILLS.label : col === totalCol ? FILLS.label : null);
      if (rowFill) cell.fill = rowFill;
    }
    return excelRow;
  };

  addRow({
    label: "전일 재고",
    sub: `${formatDate(addDays(asOfDate, -1))} 기준`,
    row: sheet.opening,
    showZero: true,
    style: { subFont: { size: 9, color: { argb: COLORS.muted } } },
  });

  const addTradeSection = (label, section) => {
    const start = rowIndex + 1;
    if (section.rows.length === 0) {
      addRow({ label, row: { values: {}, total: 0 } });
      ws.mergeCells(rowIndex, 2, rowIndex, lastCol);
      const cell = ws.getCell(rowIndex, 2);
      cell.value = "거래 없음";
      cell.font = font({ size: 9, color: { argb: COLORS.faint } });
      cell.alignment = { horizontal: "center", vertical: "middle" };
      return;
    }
    section.rows.forEach((row) => {
      const notes = row.notes
        .map((note) => `${nameText(note.itemName, note.mapped, "품목 미입력")} ${formatKg(note.quantityKg)}`)
        .join("\n");
      const excelRow = addRow({ row, note: notes, style: { noteFont: { size: 9, color: { argb: COLORS.muted } } } });
      // 거래처명 뒤에 계근 건수를 흐리게 붙인다
      excelRow.getCell(2).value = {
        richText: [
          { text: nameText(row.label, row.mapped, "거래처 미입력"), font: font() },
          { text: ` ${row.weighingCount}건`, font: font({ size: 8, color: { argb: COLORS.faint } }) },
        ],
      };
      if (row.notes.length > 1) excelRow.height = Math.max(20, row.notes.length * 14);
    });
    addRow({
      sub: "계",
      row: section.total,
      style: { fill: FILLS.total, font: { bold: true }, subFont: { color: { argb: "FF475569" } } },
    });
    ws.getCell(rowIndex, 2).alignment = { horizontal: "center", vertical: "middle" };
    ws.mergeCells(start, 1, rowIndex, 1);
    const labelCell = ws.getCell(start, 1);
    labelCell.value = label;
    labelCell.fill = FILLS.label;
  };

  addTradeSection("매입", sheet.purchase);
  addTradeSection("매출", sheet.sale);

  addRow({
    label: "조정",
    row: sheet.adjustment.total,
    note: movementsTruncated ? "보정 내역이 많아 일부만 합산했습니다." : "",
    style: { noteFont: { size: 9, color: { argb: COLORS.amber } } },
  });

  addRow({
    label: "금일 재고",
    sub: `${formatDate(asOfDate)} 기준`,
    row: sheet.closing,
    showZero: true,
    style: {
      fill: FILLS.closing,
      font: { bold: true },
      labelFont: { color: { argb: COLORS.blue } },
      subFont: { size: 9, color: { argb: "FF2563EB" } },
    },
  });

  if (Object.keys(sheet.differences).length > 0) {
    addRow({
      label: "계산 차이",
      sub: "금일 - (전일+매입-매출+조정)",
      row: {
        values: Object.fromEntries(columns.map((column) => [column.itemId, sheet.differences[column.itemId] ?? 0])),
        total: sheet.differences.total ?? 0,
      },
      note: "품목 매핑 변경 등으로 생길 수 있습니다.",
      style: {
        fill: FILLS.difference,
        font: { color: { argb: "FF92400E" } },
        subFont: { size: 9 },
        noteFont: { size: 9 },
      },
    });
  }

  for (let row = 3; row <= rowIndex; row += 1) {
    for (let col = 1; col <= lastCol; col += 1) ws.getCell(row, col).border = BORDER;
  }

  await downloadWorkbook(workbook, stockSheetFileName({ asOfDate, ownerCompany }));
};
