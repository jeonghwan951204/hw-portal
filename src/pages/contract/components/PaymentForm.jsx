import { useState } from "react";
import { formatNumber, getLocalDateString } from "../constants";
import NumericInput from "./NumericInput";

const INPUT_CLASS =
  "w-full px-3 py-2 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all bg-white";
const LABEL_CLASS = "block text-[11px] font-bold text-slate-500 mb-1";
const numberOrUndefined = (value) =>
  value === "" || value == null ? undefined : Number(value);

const calculatePaidAmount = (form) => {
  const operands = [form.paidForeign, form.paidExchange];
  if (operands.some((value) => value === "")) return "";
  return String(Math.floor(operands.reduce((result, value) => result * Number(value), 1)));
};

const withCalculatedPaidAmount = (form) => ({
  ...form,
  paidAmount: calculatePaidAmount(form),
});

const PAYMENT_FORM_RULES = {
  false: {
    initialPaidAmount: (tx) => tx.paidAmount ?? tx.amount ?? "",
    fieldChanges: {},
  },
  true: {
    initialPaidAmount: (tx) => tx.paidAmount ?? "",
    fieldChanges: {
      paidForeign: withCalculatedPaidAmount,
      paidExchange: withCalculatedPaidAmount,
    },
  },
};

// 기존 거래의 결제 정보 등록·수정
export default function PaymentForm({ isExport, tx, submitting, onSave, onCancel }) {
  const paymentFormRule = PAYMENT_FORM_RULES[isExport];
  const [form, setForm] = useState(() => ({
    paidForeign: tx.paidForeign ?? "",
    paidExchange: tx.paidExchange ?? "",
    paidAmount: paymentFormRule.initialPaidAmount(tx),
    paidDate: tx.paidDate ?? getLocalDateString(),
    paymentMemo: tx.paymentMemo ?? "",
  }));

  const handleChange = (field, value) => {
    if (
      ["paidForeign", "paidExchange", "paidAmount"].includes(field) &&
      value !== "" &&
      Number(value) < 0
    ) {
      return;
    }
    setForm((prev) => {
      const nextForm = { ...prev, [field]: value };
      const applyFieldChange = paymentFormRule.fieldChanges[field] ?? ((next) => next);
      return applyFieldChange(nextForm);
    });
  };

  const exchangePairValid =
    (form.paidExchange === "" && form.paidAmount === "") ||
    (form.paidExchange !== "" && form.paidAmount !== "");
  // 거래와 연결된 수출 계약 거래는 원화 입금액으로 실단가를 계산하므로 필수다
  const linkedExportNeedsKrw = tx.linked && isExport;
  const canSave = isExport
    ? form.paidForeign !== "" && exchangePairValid && (!linkedExportNeedsKrw || form.paidAmount !== "")
    : form.paidAmount !== "";

  const handleSave = () => {
    if (!canSave || submitting) return;
    onSave(tx.transactionId, {
      paidCurrency: isExport ? "USD" : "KRW",
      paidForeign: isExport ? numberOrUndefined(form.paidForeign) : undefined,
      paidExchange: isExport ? numberOrUndefined(form.paidExchange) : undefined,
      paidAmount: numberOrUndefined(form.paidAmount),
      paidDate: form.paidDate || undefined,
      paymentMemo: form.paymentMemo || undefined,
    });
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 animate-fadeIn">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold text-slate-600">
          결제 {tx.hasPaymentInfo ? "수정" : "입력"}
        </p>
        <p className="text-xs text-slate-400">
          정산금액 {formatNumber(tx.amount, isExport ? 2 : 0)}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {isExport && (
          <>
            <div>
              <label className={LABEL_CLASS}>수취 외화(USD)</label>
              <NumericInput
                value={form.paidForeign}
                onChange={(value) => handleChange("paidForeign", value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>환전 환율</label>
              <NumericInput
                value={form.paidExchange}
                onChange={(value) => handleChange("paidExchange", value)}
                className={INPUT_CLASS}
              />
            </div>
          </>
        )}
        <div>
          <label className={LABEL_CLASS}>{isExport ? "원화 입금액" : "실입금액"}</label>
          <NumericInput
            value={form.paidAmount}
            onChange={(value) => handleChange("paidAmount", value)}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>입금일</label>
          <input
            type="date"
            value={form.paidDate}
            onChange={(e) => handleChange("paidDate", e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div className="sm:col-span-2 lg:col-span-4">
          <label className={LABEL_CLASS}>결제 메모</label>
          <input
            type="text"
            placeholder="(선택)"
            value={form.paymentMemo}
            onChange={(e) => handleChange("paymentMemo", e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {tx.linked && (
        <p className="text-xs text-blue-600">
          {tx.paid
            ? isExport
              ? "연결된 거래가 결제 완료 상태입니다. 저장하면 바뀐 원화 입금액으로 거래의 실단가와 결제금액을 다시 반영합니다."
              : "연결된 거래가 결제 완료 상태입니다. 저장하면 바뀐 입금액을 거래의 결제금액에 반영합니다."
            : isExport
              ? "저장하면 원화 입금액÷수량을 실단가로 거래에 넣고, 거래도 결제 완료로 마감합니다. 원화 입금액이 필요합니다."
              : "저장하면 연결된 거래도 결제 완료로 마감합니다."}
        </p>
      )}

      {isExport && !exchangePairValid && (
        <p className="text-xs text-rose-500">
          환전 정보를 입력하려면 환전 환율과 원화 입금액을 함께 입력하세요.
        </p>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-semibold text-slate-500 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
        >
          취소
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={!canSave || submitting}
          className={`px-4 py-2 text-sm font-bold rounded-lg transition-all ${
            canSave && !submitting
              ? "text-white bg-blue-600 hover:bg-blue-700 active:scale-95"
              : "text-slate-400 bg-slate-100 cursor-not-allowed"
          }`}
        >
          {submitting ? "저장 중..." : "결제 저장"}
        </button>
      </div>
    </div>
  );
}
