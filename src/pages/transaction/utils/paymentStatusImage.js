// 결제 현황 탭을 엑셀 보고 양식(매입·매출 잔량, 결제해줄·결제받을 업체 표)의 PNG 이미지로 그린다.
import { formatNumber, formatUnitPriceNumber, ownerCompanyLabelOf } from "../constants";

const SCALE = 2;
const FONT_FAMILY = '"Malgun Gothic", "맑은 고딕", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const FONT = `12px ${FONT_FAMILY}`;
const BOLD_FONT = `bold 12px ${FONT_FAMILY}`;
const ROW_HEIGHT = 22;
const TITLE_HEIGHT = 22;
const CELL_PADDING = 6;
const MARGIN = 16;
const COLUMN_GAP = 56;
const ROW_GAP = 40;
const MAX_COLUMN_WIDTH = 460;
const PLAN_HEADER_COLOR = "#dce6f1";
const PAYMENT_HEADER_COLOR = "#fce4d6";
const GRID_COLOR = "#a6a6a6";
const TEXT_COLOR = "#000000";

const pad2 = (value) => String(value).padStart(2, "0");

// 예: 12/2 오전 07:00
function formatTitleTime(date) {
  const hours = date.getHours();
  return `${date.getMonth() + 1}/${date.getDate()} ${hours < 12 ? "오전" : "오후"} ${pad2(hours % 12 || 12)}:${pad2(date.getMinutes())}`;
}

const shortDate = (isoDate) => {
  const [, month, day] = isoDate.split("-");
  return `${Number(month)}/${Number(day)}`;
};

const lastDigits = (vehicleNumbers) => vehicleNumbers.map((number) => number.trim().slice(-4)).join(", ");

const itemsText = (items) =>
  items.map(({ itemName, unitPrice }) => (unitPrice == null ? itemName : `${itemName} ${formatUnitPriceNumber(unitPrice)}`)).join(" ");

function planTable(direction, rows, time) {
  const isPurchase = direction === "PURCHASE";
  const label = isPurchase ? "매입" : "매출";
  return {
    title: `${time} ${label} 잔량`,
    headerColor: PLAN_HEADER_COLOR,
    headers: [`${label} 업체`, "수량", `${label} 단가`],
    minWidths: [150, 56, 200],
    rows: rows
      .filter((row) => row.tradeDirection === direction)
      .map((row) => [
        [row.planDate, row.counterparty, row.ownerCompany && `(${ownerCompanyLabelOf(row.ownerCompany)})`].filter(Boolean).join(" "),
        row.quantity ?? "",
        [row.purchasePrice, row.memo && `(${row.memo})`].filter(Boolean).join(" "),
      ]),
  };
}

// 자사가 바뀌는 곳에 빈 줄을 넣는다.
function withOwnerGaps(rows, toCells) {
  return rows.flatMap((row, index) => {
    const cells = toCells(row);
    return index > 0 && rows[index - 1].ownerCompany !== row.ownerCompany ? [cells.map(() => ""), cells] : [cells];
  });
}

function amountText(row, isPurchase) {
  const suffix = isPurchase && row.paymentStatus === "VAT_PAID" ? " (변제)" : "";
  const amount = row.totalAmountText ? `${row.totalAmountText}${suffix}` : "";
  return `${amount}(${ownerCompanyLabelOf(row.ownerCompany)})`;
}

function totalLines(totals) {
  return totals.map(({ ownerCompany, totalAmountText, missingAmountCount }) => {
    const missing = missingAmountCount > 0 ? `미산정 ${missingAmountCount}건` : "";
    return `${ownerCompanyLabelOf(ownerCompany)}: ${[totalAmountText, missing].filter(Boolean).join(" + ")}`;
  });
}

function paymentTable(direction, payments, time) {
  const isPurchase = direction === "PURCHASE";
  const rows = payments.rows.filter((row) => row.tradeDirection === direction);
  const totals = (payments.totals ?? []).filter((total) => total.tradeDirection === direction);
  const title = isPurchase ? "결제해줄 업체" : "결제받을 업체";
  const amountHeader = isPurchase ? "결제해줄 금액" : "결제 받을 금액";
  const base = {
    title: `${time} ${title}`,
    note: isPurchase ? "공급가+세액" : "공급가액",
    headerColor: PAYMENT_HEADER_COLOR,
    totalLines: totalLines(totals),
  };

  if (isPurchase) {
    return {
      ...base,
      headers: [title, "품목 단가", amountHeader],
      minWidths: [170, 260, 130],
      rows: withOwnerGaps(rows, (row) => [
        [shortDate(row.transactionDate), row.counterpartyName, lastDigits(row.vehicleNumbers)].filter(Boolean).join(" "),
        itemsText(row.items),
        amountText(row, true),
      ]),
    };
  }
  return {
    ...base,
    headers: [title, "수량", "단가", amountHeader],
    minWidths: [150, 64, 200, 130],
    rows: withOwnerGaps(rows, (row) => {
      // 수량은 톤 단위 정수(반올림)로 적고 0톤이면 비운다.
      // 차량이 여러 대면 대수를 앞에 붙이고(6대(120톤)), 한 대면 거래처 옆에 차량번호를 적는다.
      const multiple = row.vehicleCount > 1;
      const tonValue = Math.round(Number(row.totalWeightKg ?? 0) / 1000);
      const tons = tonValue > 0 ? `${formatNumber(tonValue)}톤` : "";
      return [
        [shortDate(row.transactionDate), row.counterpartyName, !multiple && lastDigits(row.vehicleNumbers)]
          .filter(Boolean).join(" "),
        multiple ? `${row.vehicleCount}대${tons && `(${tons})`}` : tons,
        itemsText(row.items),
        amountText(row, false),
      ];
    }),
  };
}

function layoutTable(context, table) {
  context.font = FONT;
  const bodyRows = table.rows.length > 0 ? table.rows : [table.headers.map((_, index) => (index === 0 ? "없음" : ""))];
  const widths = table.headers.map((header, column) => {
    context.font = BOLD_FONT;
    const headerWidth = context.measureText(header).width;
    context.font = FONT;
    const cellWidth = Math.max(0, ...bodyRows.map((row) => context.measureText(String(row[column] ?? "")).width));
    return Math.ceil(Math.min(MAX_COLUMN_WIDTH, Math.max(table.minWidths[column], headerWidth, cellWidth) + CELL_PADDING * 2));
  });
  const totalsHeight = (table.totalLines?.length ?? 0) * ROW_HEIGHT;
  return {
    ...table,
    bodyRows,
    widths,
    width: widths.reduce((sum, width) => sum + width, 0),
    height: TITLE_HEIGHT + ROW_HEIGHT * (bodyRows.length + 1) + (totalsHeight ? totalsHeight + 4 : 0),
  };
}

function fitText(context, text, maxWidth) {
  if (context.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 0 && context.measureText(`${text.slice(0, end)}…`).width > maxWidth) end -= 1;
  return `${text.slice(0, end)}…`;
}

function drawTable(context, table, x, y) {
  context.fillStyle = TEXT_COLOR;
  context.textBaseline = "middle";
  context.font = BOLD_FONT;
  context.fillText(table.title, x + 2, y + TITLE_HEIGHT / 2);
  if (table.note) {
    const amountX = x + table.width - table.widths.at(-1);
    context.font = FONT;
    context.fillText(table.note, amountX + CELL_PADDING, y + TITLE_HEIGHT / 2);
  }

  const top = y + TITLE_HEIGHT;
  const rows = [table.headers, ...table.bodyRows];
  const tableHeight = ROW_HEIGHT * rows.length;
  context.fillStyle = table.headerColor;
  context.fillRect(x, top, table.width, ROW_HEIGHT);

  rows.forEach((row, rowIndex) => {
    let cellX = x;
    context.font = rowIndex === 0 ? BOLD_FONT : FONT;
    context.fillStyle = TEXT_COLOR;
    row.forEach((cell, column) => {
      const text = fitText(context, String(cell ?? ""), table.widths[column] - CELL_PADDING * 2);
      context.fillText(text, cellX + CELL_PADDING, top + ROW_HEIGHT * rowIndex + ROW_HEIGHT / 2);
      cellX += table.widths[column];
    });
  });

  context.strokeStyle = GRID_COLOR;
  context.lineWidth = 1;
  context.beginPath();
  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const lineY = top + ROW_HEIGHT * rowIndex + 0.5;
    context.moveTo(x, lineY);
    context.lineTo(x + table.width, lineY);
  }
  let lineX = x;
  table.widths.slice(0, -1).forEach((width) => {
    lineX += width;
    context.moveTo(lineX + 0.5, top);
    context.lineTo(lineX + 0.5, top + tableHeight);
  });
  context.stroke();

  context.strokeStyle = TEXT_COLOR;
  context.lineWidth = 2;
  context.strokeRect(x, top, table.width, tableHeight);

  if (table.totalLines?.length) {
    context.font = BOLD_FONT;
    context.fillStyle = TEXT_COLOR;
    const amountX = x + table.width - table.widths.at(-1);
    table.totalLines.forEach((line, index) => {
      const lineY = top + tableHeight + 4 + ROW_HEIGHT * index + ROW_HEIGHT / 2;
      if (index === 0) {
        context.textAlign = "right";
        context.fillText("합계", amountX - CELL_PADDING, lineY);
        context.textAlign = "left";
      }
      context.fillText(line, amountX + CELL_PADDING, lineY);
    });
  }
}

/** 이미지에 넣을 수 있는 표. 화면의 체크박스와 이미지 배치(2×2)가 이 키를 쓴다. */
export const IMAGE_TABLE_KEYS = {
  PURCHASE_PLAN: "PURCHASE_PLAN",
  SALE_PLAN: "SALE_PLAN",
  PURCHASE_PAYMENT: "PURCHASE_PAYMENT",
  SALE_PAYMENT: "SALE_PAYMENT",
};

const GRID = [
  [IMAGE_TABLE_KEYS.PURCHASE_PLAN, IMAGE_TABLE_KEYS.SALE_PLAN],
  [IMAGE_TABLE_KEYS.PURCHASE_PAYMENT, IMAGE_TABLE_KEYS.SALE_PAYMENT],
];

/**
 * 결제 현황과 예정 내역을 엑셀 보고 양식의 PNG Blob으로 만든다.
 * selectedKeys가 비어 있으면 네 표를 모두 그리고, 있으면 고른 표만 원래 자리 순서대로 그린다.
 */
export async function renderPaymentStatusImage({ payments, plans, selectedKeys = [] }) {
  await document.fonts?.ready;
  const time = formatTitleTime(payments.loadedAt ?? new Date());
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const planRows = plans?.rows ?? [];
  const builders = {
    [IMAGE_TABLE_KEYS.PURCHASE_PLAN]: () => planTable("PURCHASE", planRows, time),
    [IMAGE_TABLE_KEYS.SALE_PLAN]: () => planTable("SALE", planRows, time),
    [IMAGE_TABLE_KEYS.PURCHASE_PAYMENT]: () => paymentTable("PURCHASE", payments, time),
    [IMAGE_TABLE_KEYS.SALE_PAYMENT]: () => paymentTable("SALE", payments, time),
  };
  const selected = new Set(selectedKeys.length > 0 ? selectedKeys : Object.values(IMAGE_TABLE_KEYS));
  // 고른 표가 없는 행·열은 빼고 나머지를 붙여서 배치한다.
  const grid = GRID
    .map((row) => row.map((key) => (selected.has(key) ? layoutTable(context, builders[key]()) : null)))
    .filter((row) => row.some(Boolean));
  const columnIndexes = [0, 1].filter((column) => grid.some((row) => row[column]));
  const columnWidths = columnIndexes.map((column) => Math.max(...grid.map((row) => row[column]?.width ?? 0)));
  const rowHeights = grid.map((row) => Math.max(...row.map((table) => table?.height ?? 0)));
  const width = MARGIN * 2 + columnWidths.reduce((sum, value) => sum + value, 0) + COLUMN_GAP * (columnWidths.length - 1);
  const height = MARGIN * 2 + rowHeights.reduce((sum, value) => sum + value, 0) + ROW_GAP * (rowHeights.length - 1);

  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  context.scale(SCALE, SCALE);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);

  let y = MARGIN;
  grid.forEach((row, rowIndex) => {
    let x = MARGIN;
    columnIndexes.forEach((column, index) => {
      if (row[column]) drawTable(context, row[column], x, y);
      x += columnWidths[index] + COLUMN_GAP;
    });
    y += rowHeights[rowIndex] + ROW_GAP;
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("이미지를 만들지 못했습니다."))), "image/png");
  });
}
