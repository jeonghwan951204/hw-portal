import { Fragment } from "react";
import Button from "../../../components/Button";
import WeighingDetail from "./WeighingDetail";
import {
  formatAmount,
  formatDate,
  formatUnitPrice,
  formatWeight,
  ownerCompanyLabelOf,
} from "../constants";

const rowToggleProps = (weighing, expanded, onToggleDetail) => ({
  onClick: () => onToggleDetail(weighing.id),
  onKeyDown: (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onToggleDetail(weighing.id);
  },
  tabIndex: 0,
  "aria-expanded": expanded,
  title: "누르면 상세정보를 펼칩니다",
});

export default function WeighingList({
  weighings,
  totalCount,
  loading,
  error,
  expandedId,
  onToggleDetail,
  onRetry,
  slipDownloadingId,
  slipError,
  onDownloadSlip,
  exporting,
  onExport,
}) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-14 text-center text-sm text-slate-400 shadow-sm">
        계근 목록을 불러오는 중입니다.
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-10 text-center shadow-sm">
        <p className="text-sm text-red-600">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-100"
        >
          다시 시도
        </button>
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <h2 className="text-sm font-bold text-slate-700">계근 목록</h2>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
            {totalCount}건
          </span>
          {totalCount > 0 && (
            <Button variant="secondary" size="sm" disabled={exporting} onClick={onExport}>
              {exporting ? "엑셀 생성 중…" : "엑셀 생성"}
            </Button>
          )}
        </div>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[72rem] table-fixed text-[13px]">
          <thead className="bg-slate-50 text-xs text-slate-400">
            <tr>
              <th className="w-[6%] px-2 py-2 text-center font-semibold">구분</th>
              <th className="w-[7%] px-2 py-2 text-center font-semibold">회사구분</th>
              <th className="w-[10%] px-2 py-2 text-left font-semibold">계량일자</th>
              <th className="w-[13%] px-2 py-2 text-left font-semibold">거래처</th>
              <th className="w-[8%] px-2 py-2 text-left font-semibold">품목</th>
              <th className="w-[10%] px-2 py-2 text-left font-semibold">차량번호</th>
              <th className="w-[9%] px-2 py-2 text-right font-semibold">1차중량</th>
              <th className="w-[9%] px-2 py-2 text-right font-semibold">2차중량</th>
              <th className="w-[9%] px-2 py-2 text-right font-semibold">실중량</th>
              <th className="w-[9%] px-2 py-2 text-right font-semibold">단가</th>
              <th className="w-[10%] px-2 py-2 text-right font-semibold">금액</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {weighings.length === 0 && (
              <tr>
                <td colSpan={11} className="px-4 py-12 text-center text-sm text-slate-400">
                  {totalCount === 0 ? "등록된 계근 내역이 없습니다." : "검색 조건에 맞는 계근 내역이 없습니다."}
                </td>
              </tr>
            )}
            {weighings.map((weighing) => {
              const expanded = expandedId === weighing.id;
              return (
                <Fragment key={weighing.id}>
                  <tr
                    {...rowToggleProps(weighing, expanded, onToggleDetail)}
                    className={`cursor-pointer transition-colors hover:bg-blue-50/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                      expanded ? "bg-blue-50/30" : ""
                    }`}
                  >
                    <td className="whitespace-nowrap px-2 py-1.5 text-center">
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        weighing.type === "매출"
                          ? "bg-violet-50 text-violet-600"
                          : "bg-blue-50 text-blue-600"
                      }`}>
                        {weighing.type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-center">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {ownerCompanyLabelOf(weighing.ownerCompany)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-slate-600">{formatDate(weighing.weighedAt)}</td>
                    <td className="truncate px-2 py-1.5 font-semibold text-slate-800" title={weighing.companyName}>{weighing.companyName}</td>
                    <td className="truncate px-2 py-1.5 text-slate-600" title={weighing.itemName}>{weighing.itemName}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-slate-600">{weighing.vehicleNumber}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-right font-mono text-slate-600">{formatWeight(weighing.firstWeight)}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-right font-mono text-slate-600">{formatWeight(weighing.secondWeight)}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-right font-mono text-slate-700">{formatWeight(weighing.netWeight)}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-right font-mono text-slate-600">{formatUnitPrice(weighing.unitPrice, weighing.currency, weighing.priceUnit)}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-right font-mono font-semibold text-slate-800">{formatAmount(weighing.amount, weighing.currency)}</td>
                  </tr>
                  {expanded && (
                    <tr>
                      <td colSpan={11} className="px-3 pb-3 pt-1">
                        <WeighingDetail
                    weighing={weighing}
                    slipDownloading={slipDownloadingId === weighing.id}
                    slipDownloadDisabled={slipDownloadingId != null}
                    slipError={slipError?.id === weighing.id ? slipError.message : ""}
                    onDownloadSlip={onDownloadSlip}
                  />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-slate-100 md:hidden">
        {weighings.length === 0 && (
          <p className="px-4 py-12 text-center text-sm text-slate-400">
            {totalCount === 0 ? "등록된 계근 내역이 없습니다." : "검색 조건에 맞는 계근 내역이 없습니다."}
          </p>
        )}
        {weighings.map((weighing) => {
          const expanded = expandedId === weighing.id;
          return (
            <article
              key={weighing.id}
              {...rowToggleProps(weighing, expanded, onToggleDetail)}
              className={`cursor-pointer px-4 py-3 transition-colors ${expanded ? "bg-blue-50/30" : ""}`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    weighing.type === "매출"
                      ? "bg-violet-50 text-violet-600"
                      : "bg-blue-50 text-blue-600"
                  }`}>
                    {weighing.type}
                  </span>
                  <p className="min-w-0 truncate text-sm font-bold text-slate-800">{weighing.companyName}</p>
                </div>
                <p className="shrink-0 text-xs text-slate-400">{formatDate(weighing.weighedAt)}</p>
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                <div className="flex justify-between gap-2"><dt className="text-slate-400">품목</dt><dd className="font-medium text-slate-600">{weighing.itemName}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-slate-400">차량번호</dt><dd className="font-medium text-slate-600">{weighing.vehicleNumber}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-slate-400">1차중량</dt><dd className="font-medium text-slate-600">{formatWeight(weighing.firstWeight)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-slate-400">2차중량</dt><dd className="font-medium text-slate-600">{formatWeight(weighing.secondWeight)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-slate-400">실중량</dt><dd className="font-medium text-slate-700">{formatWeight(weighing.netWeight)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-slate-400">단가</dt><dd className="font-medium text-slate-600">{formatUnitPrice(weighing.unitPrice, weighing.currency, weighing.priceUnit)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-slate-400">금액</dt><dd className="font-bold text-slate-800">{formatAmount(weighing.amount, weighing.currency)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-slate-400">회사구분</dt><dd className="font-bold text-slate-600">{ownerCompanyLabelOf(weighing.ownerCompany)}</dd></div>
              </dl>
              {expanded && (
                <div className="mt-3" onClick={(event) => event.stopPropagation()}>
                  <WeighingDetail
                    weighing={weighing}
                    slipDownloading={slipDownloadingId === weighing.id}
                    slipDownloadDisabled={slipDownloadingId != null}
                    slipError={slipError?.id === weighing.id ? slipError.message : ""}
                    onDownloadSlip={onDownloadSlip}
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
