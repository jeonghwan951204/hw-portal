// 기간 통계 칸의 계근 목록 → 엑셀(xlsx). 모달 PeriodTradeWeighingModal 과 같은 요약·열을 쓰고, 페이지 구분 없이 전체 계근을 담는다.
// 화면은 계량일 옆에 시각, 단가 아래에 '매출 줄 평균'을 작게 붙이지만 엑셀은 각각 열로 나눈다.
import { createWorkbook, downloadWorkbook, numberFmt, quantityNumFmt } from "../../../utils/excel";
import { formatDate, ownerCompanyLabelOf, periodDirectionLabelOf, periodWeighingConditionText } from "../constants";

const THIN = { style: "thin", color: { argb: "FFE2E8F0" } }; // slate-200
const BORDER = { top: THIN, left: THIN, bottom: THIN, right: THIN };
const fill = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const font = (options = {}) => ({ name: "맑은 고딕", size: 10, color: { argb: "FF334155" }, ...options });
const MUTED = "FF64748B";
const FAINT = "FF94A3B8";
const AMBER = "FFD97706";

const columnsOf = (tradeDirection) => [
  { header: "계량일", width: 12, align: "center", value: (row) => formatDate(row.weighingDate) },
  { header: "계량 시각", width: 10, align: "center", value: (row) => (row.secondWeighedAt ? row.secondWeighedAt.slice(0, 5) : "") },
  { header: "자사", width: 8, align: "center", value: (row) => ownerCompanyLabelOf(row.ownerCompany) },
  {
    header: "거래처",
    width: 24,
    value: (row) => `${row.companyName ?? "거래처 미입력"}${row.companyId == null ? " (미매핑)" : ""}`,
    color: (row) => (row.companyName == null ? FAINT : null),
  },
  { header: "품목", width: 14, value: (row) => row.itemName },
  { header: "차량번호", width: 13, value: (row) => row.vehicleNumber },
  { header: "실중량(kg)", width: 13, number: (row) => row.netWeightKg, fmt: quantityNumFmt },
  {
    header: tradeDirection === "PURCHASE" ? "인수량(kg)" : "단가 수량(kg)",
    width: 14,
    number: (row) => row.priceQuantityKg,
    fmt: quantityNumFmt,
    color: () => MUTED,
  },
  {
    header: "단가(원/kg)",
    width: 13,
    number: (row) => row.unitPrice,
    fmt: (value) => numberFmt(value, 2),
    bold: true,
    // 단가가 없으면 화면처럼 '단가 없음'
    empty: { text: "단가 없음", color: AMBER },
  },
  { header: "단가 기준", width: 12, value: (row) => (row.unitPrice != null && row.saleLineApplied ? "매출 줄 평균" : ""), color: () => FAINT },
  { header: "금액(원)", width: 15, number: (row) => row.amount, fmt: (value) => numberFmt(value, 0) },
  {
    header: "거래",
    width: 10,
    value: (row) => (row.transactionId == null ? "미배정" : `#${row.transactionId}`),
    color: (row) => (row.transactionId == null ? FAINT : MUTED),
  },
];

export const periodTradeWeighingFileName = ({ label, tradeDirection, conditions }) =>
  `계근목록_${label}_${tradeDirection === "PURCHASE" ? "매입" : "매출"}_${conditions.dateFrom}_${conditions.dateTo}.xlsx`;

export const exportPeriodTradeWeighingExcel = async ({ target, rows }) => {
  const columns = columnsOf(target.tradeDirection);
  const lastCol = columns.length;
  const workbook = await createWorkbook();
  const ws = workbook.addWorksheet("계근 목록", {
    views: [{ state: "frozen", ySplit: 5 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws.columns = columns.map((column) => ({ width: column.width }));

  // 1행: 모달 제목, 2행: 조회 조건, 3행: 칸 통계 요약
  ws.mergeCells(1, 1, 1, lastCol);
  ws.getCell(1, 1).value = `${target.label} · ${periodDirectionLabelOf(target.tradeDirection)} 계근 목록`;
  ws.getCell(1, 1).font = font({ size: 14, bold: true, color: { argb: "FF1E293B" } });
  ws.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 28;

  ws.mergeCells(2, 1, 2, lastCol);
  ws.getCell(2, 1).value = `${periodWeighingConditionText(target)} · 총 ${rows.length.toLocaleString("ko-KR")}건 · 최근 계근 순`;
  ws.getCell(2, 1).font = font({ color: { argb: MUTED } });
  ws.getCell(2, 1).alignment = { horizontal: "center" };

  // 요약은 라벨·값을 나란히 — 값은 숫자 셀로 둔다
  const stat = target.stat ?? {};
  const summary = [
    ["수량(kg)", stat.quantityKg, quantityNumFmt],
    ["건수", stat.weighingCount ?? 0, () => "#,##0"],
    ["평균 단가(원/kg)", stat.averageUnitPrice, (value) => numberFmt(value, 2)],
    ["금액(원)", stat.amount, (value) => numberFmt(value, 0)],
    ...(Number(stat.unpricedQuantityKg ?? 0) !== 0 ? [["단가 없음(kg)", stat.unpricedQuantityKg, quantityNumFmt]] : []),
  ];
  const summaryRow = ws.getRow(3);
  summaryRow.height = 20;
  summary.forEach(([label, value, fmt], index) => {
    const labelCell = summaryRow.getCell(index * 2 + 1);
    const valueCell = summaryRow.getCell(index * 2 + 2);
    const warn = label.startsWith("단가 없음");
    labelCell.value = label;
    labelCell.font = font({ size: 9, color: { argb: warn ? AMBER : MUTED } });
    labelCell.alignment = { horizontal: "right", vertical: "middle" };
    if (value != null) {
      valueCell.value = Number(value);
      valueCell.numFmt = fmt(Number(value));
    } else {
      valueCell.value = "-";
    }
    valueCell.font = font({ bold: true, color: { argb: warn ? AMBER : "FF1E293B" } });
    valueCell.alignment = { horizontal: "left", vertical: "middle" };
    [labelCell, valueCell].forEach((cell) => (cell.fill = fill("FFF8FAFC")));
  });

  // 5행: 머리글 + 자동 필터
  const header = ws.getRow(5);
  header.height = 22;
  columns.forEach((column, index) => {
    const cell = header.getCell(index + 1);
    cell.value = column.header;
    cell.font = font({ bold: true, color: { argb: "FF475569" } });
    cell.fill = fill("FFF1F5F9");
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = BORDER;
  });
  ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: lastCol } };

  rows.forEach((row, rowOffset) => {
    const excelRow = ws.getRow(6 + rowOffset);
    columns.forEach((column, index) => {
      const cell = excelRow.getCell(index + 1);
      const color = column.color?.(row);
      if (column.number) {
        const value = column.number(row);
        if (value != null) {
          cell.value = Number(value);
          cell.numFmt = column.fmt(Number(value));
          cell.font = font({ ...(column.bold ? { bold: true } : {}), ...(color ? { color: { argb: color } } : {}) });
        } else if (column.empty) {
          cell.value = column.empty.text;
          cell.font = font({ size: 9, color: { argb: column.empty.color } });
        } else {
          cell.font = font();
        }
        cell.alignment = { horizontal: "right", vertical: "middle" };
      } else {
        cell.value = column.value(row) ?? "";
        cell.font = font(color ? { color: { argb: color } } : {});
        cell.alignment = { horizontal: column.align ?? "left", vertical: "middle" };
      }
      cell.border = BORDER;
    });
  });

  await downloadWorkbook(workbook, periodTradeWeighingFileName(target));
};
