import { useEffect, useState } from "react";
import { fetchAllPeriodTradeWeighings, fetchPeriodTradeWeighings } from "../api/inventoryApi";
import { PERIOD_WEIGHING_PAGE_SIZE } from "../constants";
import { exportPeriodTradeWeighingExcel } from "../utils/periodTradeWeighingExcel";

// 모달과 엑셀이 같은 조건으로 계근을 받는다
const requestOf = (target) => ({
  ...target.conditions,
  tradeDirection: target.tradeDirection,
  itemIds: target.itemIds,
  includeSubItems: target.includeSubItems ?? true,
});

// 기간 통계 칸을 눌렀을 때 그 칸에 집계된 계근 목록을 불러온다
// target: { conditions, tradeDirection, itemIds, includeSubItems, label, stat } — conditions 는 통계를 조회한 기간·자사·거래처
export function usePeriodTradeWeighings() {
  const [target, setTarget] = useState(null);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, error: "" });
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const requestKey = target ? JSON.stringify([target, page, reloadKey]) : null;
  const loading = target != null && result.key !== requestKey;
  const data = loading ? null : result.data;
  const error = loading ? "" : result.error;

  useEffect(() => {
    if (!target) return undefined;
    let alive = true;
    fetchPeriodTradeWeighings({
      ...requestOf(target),
      page,
      size: PERIOD_WEIGHING_PAGE_SIZE,
    })
      .then((response) => {
        if (alive) setResult({ key: requestKey, data: response, error: "" });
      })
      .catch((loadError) => {
        if (alive) setResult({ key: requestKey, data: null, error: loadError.message || "계근 목록을 불러오지 못했습니다." });
      });
    return () => {
      alive = false;
    };
  }, [target, page, requestKey]);

  // 현재 페이지가 아니라 이 칸에 집계된 계근 전체를 엑셀로 내려받는다
  const exportExcel = async () => {
    if (!target || exporting) return;
    const exportTarget = target;
    setExporting(true);
    setExportError("");
    try {
      const rows = await fetchAllPeriodTradeWeighings(requestOf(exportTarget));
      await exportPeriodTradeWeighingExcel({ target: exportTarget, rows });
    } catch (exportFailure) {
      setExportError(exportFailure.message || "엑셀 파일을 만들지 못했습니다.");
    } finally {
      setExporting(false);
    }
  };

  return {
    open: (nextTarget) => {
      setTarget(nextTarget);
      setPage(1);
      setExportError("");
    },
    modal: {
      open: target != null,
      target,
      loading,
      error,
      rows: data?.content ?? [],
      totalElements: data?.totalElements ?? 0,
      pagination: {
        totalPages: data?.totalPages ?? 0,
        currentPage: page,
        onPageChange: setPage,
      },
      onRetry: () => setReloadKey((current) => current + 1),
      onClose: () => {
        setTarget(null);
        setExportError("");
      },
      exporting,
      exportError,
      onExport: exportExcel,
    },
  };
}
