// 엑셀(xlsx) 내보내기 공용 — exceljs 는 크기가 커서 버튼을 눌렀을 때만 불러온다.

export const createWorkbook = async () => {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();
  return workbook;
};

// 파일 이름에 쓸 수 없는 문자는 '_'로 바꾼다
const safeFileName = (name) => name.replace(/[\\/:*?"<>|]/g, "_");

export const downloadWorkbook = async (workbook, fileName) => {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeFileName(fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

// 정수는 소수점 없이, 소수는 digits 자리까지(엑셀 '#,##0.###' 은 정수 뒤에 점이 남아 값마다 고른다)
export const numberFmt = (value, digits = 0) =>
  digits === 0 || Number.isInteger(Number(value)) ? "#,##0" : `#,##0.${"#".repeat(digits)}`;

// 수량(kg) — 화면 formatKg 와 같은 소수 셋째 자리까지
export const quantityNumFmt = (value) => numberFmt(value, 3);
