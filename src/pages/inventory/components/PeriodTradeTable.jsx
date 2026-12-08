import { formatAveragePrice, formatKg, formatKoreanDate } from "../constants";
import { formatNumber } from "../../weighing/constants";

const hasQuantity = (stat) => Number(stat?.quantityKg ?? 0) !== 0;

// 거래가 있는 칸은 눌러서 집계된 계근 목록을 연다
function CellButton({ onClick, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${label} 계근 목록 보기`}
      className="w-full rounded-md px-1 py-0.5 text-right hover:bg-blue-50 hover:ring-1 hover:ring-blue-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
    >
      {children}
    </button>
  );
}

// 수량(kg) + 계근 건수. 거래가 없으면 '-'
function QuantityCell({ stat, label, onOpen }) {
  if (!hasQuantity(stat)) return <td className="px-4 py-2 text-right text-slate-300">-</td>;
  return (
    <td className="px-3 py-1.5 text-right tabular-nums">
      <CellButton onClick={onOpen} label={label}>
        <div>{formatKg(stat.quantityKg)}</div>
        <div className="text-[11px] text-slate-400">{stat.weighingCount}건</div>
      </CellButton>
    </td>
  );
}

// 평균 단가(원/kg) + 단가 없는 수량. 단가 없는 수량은 평균 계산에서 빠진다
function PriceCell({ stat, label, onOpen }) {
  if (!hasQuantity(stat)) return <td className="px-4 py-2 text-right text-slate-300">-</td>;
  const unpriced = Number(stat.unpricedQuantityKg ?? 0);
  return (
    <td className="px-3 py-1.5 text-right tabular-nums">
      <CellButton onClick={onOpen} label={label}>
        <div className={stat.averageUnitPrice == null ? "text-slate-300" : "font-semibold text-slate-800"}>
          {formatAveragePrice(stat.averageUnitPrice)}
        </div>
        {unpriced !== 0 && <div className="text-[11px] text-amber-600">단가 없음 {formatKg(unpriced)} kg</div>}
      </CellButton>
    </td>
  );
}

const sameStock = (a, b) => Number(a?.openingKg ?? 0) === Number(b?.openingKg ?? 0);

const sameStat = (a, b) =>
  Number(a?.quantityKg ?? 0) === Number(b?.quantityKg ?? 0) && Number(a?.weighingCount ?? 0) === Number(b?.weighingCount ?? 0);

// 합계 행 아래 총 금액 칸. 단가가 없는 수량은 금액에서 빠지므로 함께 알린다
function AmountCell({ stat }) {
  const unpriced = Number(stat?.unpricedQuantityKg ?? 0);
  return (
    <td colSpan={2} className="border-l border-slate-200 px-4 py-2.5 text-right tabular-nums">
      {stat?.amount == null ? (
        <span className="text-slate-300">-</span>
      ) : (
        <span>{formatNumber(stat.amount)} 원</span>
      )}
      {unpriced !== 0 && <div className="text-[11px] font-normal text-amber-600">단가 없음 {formatKg(unpriced)} kg 제외</div>}
    </td>
  );
}

// 기초 재고(kg) 칸. 음수 재고는 숨기지 않고 강조한다
function StockCell({ value }) {
  const number = Number(value ?? 0);
  if (value == null || number === 0) return <td className="border-l border-slate-200 px-4 py-2 text-right text-slate-300">-</td>;
  const tone = number < 0 ? "text-red-600" : "font-semibold text-slate-800";
  return <td className={`border-l border-slate-200 px-4 py-2 text-right tabular-nums ${tone}`}>{formatKg(value)}</td>;
}

// 한 행의 매입·매출 네 칸. itemId 가 없으면 합계 행. includeSubItems 가 false 면 품목 자체 값이다
function TradeCells({ itemId = null, includeSubItems = true, label, purchase, sale, onOpenWeighings }) {
  const open = (tradeDirection, stat) => () => onOpenWeighings({ itemId, includeSubItems, label, tradeDirection, stat });
  const purchaseLabel = `${label} 매입`;
  const saleLabel = `${label} 매출`;
  return (
    <>
      <QuantityCell stat={purchase} label={purchaseLabel} onOpen={open("PURCHASE", purchase)} />
      <PriceCell stat={purchase} label={purchaseLabel} onOpen={open("PURCHASE", purchase)} />
      <QuantityCell stat={sale} label={saleLabel} onOpen={open("SALE", sale)} />
      <PriceCell stat={sale} label={saleLabel} onOpen={open("SALE", sale)} />
    </>
  );
}

// 기간 통계 — 품목 트리별 기초 재고, 매입·매출 수량과 평균 단가, 하단 합계
export default function PeriodTradeTable({
  loading,
  error,
  dateFrom,
  dateTo,
  rows,
  parentIds,
  ownExactIds,
  collapsedIds,
  totalPurchase,
  totalSale,
  totalStock,
  showStock,
  onToggleCollapse,
  onExpandAll,
  onCollapseAll,
  onRetry,
  onOpenWeighings,
}) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-14 text-center text-sm text-slate-400 shadow-sm">
        기간 통계를 불러오는 중입니다.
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
        <div>
          <h2 className="text-sm font-bold text-slate-700">
            품목별 기간 통계
            <span className="ml-2 text-xs font-semibold text-slate-400">
              {formatKoreanDate(dateFrom)} ~ {formatKoreanDate(dateTo)}
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            원본 계근데이터의 실중량 기준입니다. 펼친 상위 품목 행은 그 품목으로 직접 계근된 값만, 접은 상위 품목 행은
            하위 품목을 포함한 합계(하위 포함)를 보여줍니다. 평균 단가는 단가가 있는 계근의 가중 평균(원/kg)이며 매입은
            인수량으로 가중합니다. 총 금액은 단가가 있는 계근의 금액 합계입니다. 수량·단가 칸을 누르면 집계된 계근 목록을 볼 수 있습니다.
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {showStock
              ? "기초 재고는 시작일 전날 끝 기준 재고입니다(재고 현황과 같은 기준)."
              : "재고는 거래처별로 나뉘지 않아 거래처를 고르면 기초 재고를 표시하지 않습니다."}
          </p>
        </div>
        {parentIds.size > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onExpandAll} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-50">
              모두 펼치기
            </button>
            <button type="button" onClick={onCollapseAll} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-50">
              모두 접기
            </button>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-slate-400">표시할 품목이 없습니다.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={`w-full text-[13px] ${showStock ? "min-w-[52rem]" : "min-w-[44rem]"}`}>
            <thead className="bg-slate-50 text-xs text-slate-400">
              <tr>
                <th rowSpan={2} className="px-4 py-2 text-left font-semibold">품목</th>
                {showStock && (
                  <th rowSpan={2} className="border-l border-slate-200 px-4 py-2 text-right font-bold text-slate-600">기초 재고(kg)</th>
                )}
                <th colSpan={2} className="border-l border-slate-200 px-4 pt-2 text-center font-bold text-blue-600">매입 (입고)</th>
                <th colSpan={2} className="border-l border-slate-200 px-4 pt-2 text-center font-bold text-rose-600">매출 (출고)</th>
              </tr>
              <tr>
                <th className="border-l border-slate-200 px-4 pb-2 pt-1 text-right font-semibold">수량(kg)</th>
                <th className="px-4 pb-2 pt-1 text-right font-semibold">평균 단가(원/kg)</th>
                <th className="border-l border-slate-200 px-4 pb-2 pt-1 text-right font-semibold">수량(kg)</th>
                <th className="px-4 pb-2 pt-1 text-right font-semibold">평균 단가(원/kg)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => {
                const key = String(row.itemId);
                const hasChildren = parentIds.has(key);
                const collapsed = collapsedIds.has(key);
                // 하위 품목 행이 아래에 보이면 겹치지 않게 품목 자체 값을, 아니면 하위 포함 합계를 보여준다.
                // 단 고르지 않은 하위 품목 값이 있으면(품목 선택 조회) 자체 값만으로는 빠지는 값이 생기므로 하위 포함 합계를 둔다
                const showsOwn = hasChildren && !collapsed && ownExactIds.has(key);
                const includesSubItems =
                  !showsOwn &&
                  (hasChildren ||
                    !sameStat(row.purchase, row.ownPurchase) ||
                    !sameStat(row.sale, row.ownSale) ||
                    (showStock && !sameStock(row.stock, row.ownStock)));
                const stock = showsOwn ? row.ownStock : row.stock;
                return (
                  <tr key={key} className="hover:bg-slate-50/60">
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-1" style={{ paddingLeft: `${row.depth * 1.25}rem` }}>
                        {hasChildren ? (
                          <button
                            type="button"
                            onClick={() => onToggleCollapse(row.itemId)}
                            aria-label={collapsed ? "펼치기" : "접기"}
                            className="flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className={`h-3.5 w-3.5 transition-transform ${collapsed ? "-rotate-90" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                          </button>
                        ) : (
                          <span className="w-5 text-center text-slate-300">{row.depth > 0 ? "└" : ""}</span>
                        )}
                        <span className={row.depth === 0 ? "font-semibold text-slate-800" : "text-slate-700"}>{row.itemName}</span>
                        {includesSubItems && (
                          <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">하위 포함</span>
                        )}
                      </div>
                    </td>
                    {showStock && <StockCell value={stock?.openingKg} />}
                    <TradeCells
                      itemId={row.itemId}
                      includeSubItems={!showsOwn}
                      label={showsOwn ? `${row.itemName}(자체)` : includesSubItems ? `${row.itemName}(하위 포함)` : row.itemName}
                      purchase={showsOwn ? row.ownPurchase : row.purchase}
                      sale={showsOwn ? row.ownSale : row.sale}
                      onOpenWeighings={onOpenWeighings}
                    />
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-800">
              <tr>
                <td className="px-4 py-2.5">합계</td>
                {showStock && <StockCell value={totalStock?.openingKg} />}
                <TradeCells label="합계" purchase={totalPurchase} sale={totalSale} onOpenWeighings={onOpenWeighings} />
              </tr>
              <tr className="border-t border-slate-200">
                <td className="px-4 py-2.5">총 금액</td>
                {showStock && <td className="border-l border-slate-200" />}
                <AmountCell stat={totalPurchase} />
                <AmountCell stat={totalSale} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
