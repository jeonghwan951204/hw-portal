import { useEffect, useMemo, useState } from "react";
import { getDateRangeLimits, normalizeDateRangeChange } from "../../../utils/validate";
import { useCompanySearch } from "../../contract/hooks/useCompanySearch";
import { useToast } from "../../contract/hooks/useToast";
import { useItemOptions } from "../../transaction/hooks/useItemOptions";
import { fetchPeriodTrades } from "../api/inventoryApi";
import { getLocalDateString, OWNER_COMPANY_OPTIONS } from "../constants";
import { usePeriodTradeWeighings } from "./usePeriodTradeWeighings";
import { filterCollapsedRows, orderItemTree, parentIdsOf, sortStockItemsByItemOrder } from "../utils/itemTree";
import { exportPeriodTradeExcel } from "../utils/periodTradeExcel";

const SEARCH_DEBOUNCE_MS = 300;

const sumOf = (stats, field) => stats.reduce((total, stat) => total + Number(stat?.[field] ?? 0), 0);
const closeTo = (a, b) => Math.abs(a - b) < 0.0001;

// 자체 값 + 바로 아래 하위 품목 행들의 하위 포함 값이 이 품목의 하위 포함 값과 같은 품목 id 집합(매입·매출·기초 재고 모두).
// 이 품목만 펼쳤을 때 자체 값을 보여줘도 보이는 행의 합이 합계와 맞는다.
// 품목 선택 조회에서 하위 품목 일부만 골랐으면 고르지 않은 하위 품목 값이 빠지므로 제외된다.
const ownExactIdsOf = (rows) => {
  const childrenOf = new Map();
  rows.forEach((row) => {
    if (row.parentItemId == null) return;
    const key = String(row.parentItemId);
    if (!childrenOf.has(key)) childrenOf.set(key, []);
    childrenOf.get(key).push(row);
  });
  const exact = new Set();
  childrenOf.forEach((children, key) => {
    const row = rows.find((candidate) => String(candidate.itemId) === key);
    if (!row) return;
    const matches = [
      ["purchase", "ownPurchase", ["quantityKg", "weighingCount"]],
      ["sale", "ownSale", ["quantityKg", "weighingCount"]],
      ["stock", "ownStock", ["openingKg"]],
    ].every(([subtree, own, fields]) =>
      fields.every((field) =>
        closeTo(sumOf([row[own], ...children.map((child) => child[subtree])], field), Number(row[subtree]?.[field] ?? 0)),
      ),
    );
    if (matches) exact.add(key);
  });
  return exact;
};

// 기본 조회 기간은 이번 달 1일 ~ 오늘 (서버 기본값과 같다)
// (companyName 은 거래처 셀렉트 표시용이며 검색에는 companyId 만 보낸다)
const createInitialFilters = (today) => ({
  startDate: `${today.slice(0, 8)}01`,
  endDate: today,
  ownerCompany: "",
  companyId: "",
  companyName: "",
  itemIds: [],
});

// 기간 통계 탭 — 기간·자사·거래처·품목 조건으로 품목별 매입/매출 수량과 평균 단가를 불러온다
export function useInventoryPeriodTrades() {
  const [today] = useState(getLocalDateString);
  const [initialFilters] = useState(() => createInitialFilters(today));
  const [filters, setFilters] = useState(initialFilters);
  const [reloadKey, setReloadKey] = useState(0);
  // 어떤 조건의 결과인지 함께 보관 — 현재 조건과 다르면 로딩 중으로 본다
  const [result, setResult] = useState({ key: null, data: null, error: "" });
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());
  const companySearch = useCompanySearch();
  const items = useItemOptions();
  const itemOptions = useMemo(() => orderItemTree(items), [items]);
  const weighings = usePeriodTradeWeighings();
  const [exporting, setExporting] = useState(false);
  const { toast, showToast } = useToast();

  const requestKey = JSON.stringify([filters, reloadKey]);
  const loading = result.key !== requestKey;
  const data = loading ? null : result.data;
  const error = loading ? "" : result.error;

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      fetchPeriodTrades({
        dateFrom: filters.startDate,
        dateTo: filters.endDate,
        ownerCompany: filters.ownerCompany,
        companyId: filters.companyId,
        itemIds: filters.itemIds,
      })
        .then((response) => {
          if (alive) setResult({ key: requestKey, data: response, error: "" });
        })
        .catch((loadError) => {
          if (alive) {
            setResult({ key: requestKey, data: null, error: loadError.message || "기간 통계를 불러오지 못했습니다." });
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [filters, requestKey]);

  const updateFilters = (patch) => setFilters((current) => ({ ...current, ...patch }));

  // 품목 행은 재고 현황과 같이 품목 API(/api/items) 응답 순서를 따른다
  const rows = useMemo(() => sortStockItemsByItemOrder(data?.items ?? [], items), [data, items]);
  const parentIds = parentIdsOf(rows);
  const ownExactIds = useMemo(() => ownExactIdsOf(rows), [rows]);

  // 칸을 누르면 통계를 조회한 조건 그대로 계근 목록을 연다. 품목 행은 그 품목, 합계 행은 선택 품목 전체.
  // includeSubItems 가 false 면(하위 품목 행이 따로 보이는 상위 품목) 그 품목에 직접 연결된 계근만 연다
  const openWeighings = ({ itemId = null, includeSubItems = true, label, tradeDirection, stat }) => {
    if (!data) return;
    weighings.open({
      conditions: {
        dateFrom: data.dateFrom,
        dateTo: data.dateTo,
        ownerCompany: filters.ownerCompany,
        companyId: filters.companyId,
      },
      companyName: filters.companyName,
      tradeDirection,
      itemIds: itemId == null ? filters.itemIds : [itemId],
      includeSubItems,
      label,
      stat,
    });
  };

  const visibleRows = filterCollapsedRows(rows, collapsedIds);
  // 엑셀은 통계를 조회한 조건과 화면에 보이는 행(접기·펼치기 상태)을 그대로 쓴다
  const showStock = data?.companyId == null;

  const exportExcel = async () => {
    if (!data || exporting) return;
    setExporting(true);
    try {
      const itemNameOf = new Map(items.map((item) => [String(item.id), item.name]));
      await exportPeriodTradeExcel({
        dateFrom: data.dateFrom,
        dateTo: data.dateTo,
        ownerCompany: filters.ownerCompany,
        companyName: filters.companyName,
        itemNames: filters.itemIds.map((id) => itemNameOf.get(String(id)) ?? String(id)),
        rows: visibleRows,
        parentIds,
        ownExactIds,
        collapsedIds,
        totalPurchase: data.totalPurchase,
        totalSale: data.totalSale,
        totalStock: data.totalStock,
        showStock,
      });
    } catch (exportError) {
      showToast("error", exportError.message || "엑셀 파일을 만들지 못했습니다.");
    } finally {
      setExporting(false);
    }
  };

  return {
    toolbar: {
      ...filters,
      today,
      ownerCompanyOptions: OWNER_COMPANY_OPTIONS,
      companySearch,
      itemOptions,
      dateLimits: getDateRangeLimits(filters.startDate, filters.endDate),
      hasFilters: JSON.stringify(filters) !== JSON.stringify(initialFilters),
      onDateRangeChange: (field, value) =>
        updateFilters(normalizeDateRangeChange({ startDate: filters.startDate, endDate: filters.endDate, field, value })),
      onOwnerCompanyChange: (value) => updateFilters({ ownerCompany: value }),
      onCompanyChange: (company) => updateFilters({ companyId: company.id ?? "", companyName: company.name ?? "" }),
      onSelectedItemIdsChange: (ids) => updateFilters({ itemIds: ids }),
      onReset: () => setFilters(initialFilters),
    },
    unmapped: {
      unmapped: loading || error ? null : data?.unmapped ?? null,
      target: "기간 통계",
    },
    table: {
      loading,
      error,
      dateFrom: data?.dateFrom ?? filters.startDate,
      dateTo: data?.dateTo ?? filters.endDate,
      rows: visibleRows,
      parentIds,
      ownExactIds,
      collapsedIds,
      totalPurchase: data?.totalPurchase ?? null,
      totalSale: data?.totalSale ?? null,
      totalStock: data?.totalStock ?? null,
      // 재고는 거래처별로 나뉘지 않으므로 거래처 조건으로 조회한 결과에서는 보여주지 않는다
      showStock,
      onToggleCollapse: (itemId) =>
        setCollapsedIds((current) => {
          const next = new Set(current);
          const key = String(itemId);
          if (next.has(key)) next.delete(key);
          else next.add(key);
          return next;
        }),
      onExpandAll: () => setCollapsedIds(new Set()),
      onCollapseAll: () => setCollapsedIds(new Set(parentIds)),
      onRetry: () => setReloadKey((current) => current + 1),
      onOpenWeighings: openWeighings,
      exporting,
      onExport: exportExcel,
    },
    weighingModal: weighings.modal,
    toast,
  };
}
