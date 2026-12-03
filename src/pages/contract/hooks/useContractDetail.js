import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  calculateSettlement,
  confirmPrice,
  createContractPrice,
  createTransaction,
  deleteContract,
  deleteTransaction,
  fetchContractDetail,
  fetchContractPrices,
  fetchTransactionStatistics,
  fetchTransactions,
  fetchWeighingCandidates,
  recalcPrice,
  revertWeighingPayment,
  updateContractPrice,
  updateContractStatus,
  updateTransaction,
  updateTransactionPayment,
} from "../api/contractApi";
import { ENUM_GROUPS } from "../api/enumsApi";
import { getLocalDateString, toKrwPerKg, toRoundedInput } from "../constants";
import { useEnums } from "./useEnums";
import { useToast } from "./useToast";

const DETAIL_ENUMS = [
  ENUM_GROUPS.OWNER_COMPANY,
  ENUM_GROUPS.CONTRACT_STATUS,
  ENUM_GROUPS.PRICE_TYPE,
  ENUM_GROUPS.PRICE_SOURCE,
  ENUM_GROUPS.CALC_METHOD,
];

const numOrUndef = (v) => (v === "" || v == null ? undefined : Number(v));
// source: MANUAL(직접 입력) | WEIGHING(거래관리의 거래를 참조)
const emptyTxForm = () => ({
  source: "MANUAL",
  weighingTransactionId: "",
  date: getLocalDateString(),
  itemId: "",
  priceType: "",
  quantity: "",
  finalSettlement: false,
  withPayment: false,
  paidAmount: "",
  paidForeign: "",
  paidExchange: "",
  paidDate: "",
  paymentMemo: "",
});

export function useContractDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast, showToast } = useToast();
  const { enums, labelOf } = useEnums(DETAIL_ENUMS);

  const [detail, setDetail] = useState(null);
  const [contractPrices, setContractPrices] = useState([]); // PriceDetailResponse[]
  const [pricesLoading, setPricesLoading] = useState(true);
  const [pricesError, setPricesError] = useState("");
  const [transactions, setTransactions] = useState([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsError, setTransactionsError] = useState("");
  const [transactionStatistics, setTransactionStatistics] = useState(null);
  const [statisticsLoading, setStatisticsLoading] = useState(false);
  const [statisticsError, setStatisticsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("price");

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);
  const [recalculatingId, setRecalculatingId] = useState(null);
  const [updatingPriceId, setUpdatingPriceId] = useState(null);
  const [priceEditForm, setPriceEditForm] = useState(null);
  const [priceCreateForm, setPriceCreateForm] = useState(null);
  const [creatingPrice, setCreatingPrice] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  // 원화 환산 계산기 — 사용자가 바꾼 값만 보관 (null 이면 확정가 기본값 사용)
  const [krwOverride, setKrwOverride] = useState({ unitPrice: null, exchange: null });

  const [txForm, setTxForm] = useState(emptyTxForm);
  const [txFormOpen, setTxFormOpen] = useState(false);
  const [submittingTx, setSubmittingTx] = useState(false);
  const [settlementPreview, setSettlementPreview] = useState(null);
  const [settlementCalculating, setSettlementCalculating] = useState(false);
  const [settlementError, setSettlementError] = useState("");
  const [expandedPaymentId, setExpandedPaymentId] = useState(null);
  const [submittingPaymentId, setSubmittingPaymentId] = useState(null);
  const [expandedEditId, setExpandedEditId] = useState(null);
  const [submittingEditId, setSubmittingEditId] = useState(null);
  // 마지막 정산 거래 수정 시 수량 기준 정산가 재계산 미리보기
  const [editSettlementQuantity, setEditSettlementQuantity] = useState("");
  const [editSettlementPreview, setEditSettlementPreview] = useState(null);
  const [editSettlementCalculating, setEditSettlementCalculating] = useState(false);
  const [editSettlementError, setEditSettlementError] = useState("");
  const [deleteTransactionId, setDeleteTransactionId] = useState(null);
  const [deletingTransactionId, setDeletingTransactionId] = useState(null);
  // 거래 연결 후보 (거래관리의 진행 중인 매출 거래)
  const [candidates, setCandidates] = useState([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [candidatesError, setCandidatesError] = useState("");
  // 연결된 거래의 결제 되돌리기 확인
  const [revertTransactionId, setRevertTransactionId] = useState(null);
  const [revertingTransactionId, setRevertingTransactionId] = useState(null);

  // 계약의 전체 단가 상세(기간·확정·기준값 + 품목별 최종단가) 로드
  const loadPrices = async () => {
    setPricesLoading(true);
    setPricesError("");
    try {
      const prices = (await fetchContractPrices(id)) ?? [];
      setContractPrices(prices);
      setKrwOverride({ unitPrice: null, exchange: null }); // 단가가 바뀌면 계산기도 기본값으로
    } catch (e) {
      setContractPrices([]);
      setPricesError(e.message || "계약 단가를 불러오지 못했습니다");
    } finally {
      setPricesLoading(false);
    }
  };

  const loadTransactions = async () => {
    setTransactionsLoading(true);
    setTransactionsError("");
    try {
      const txs = (await fetchTransactions(id)) ?? [];
      setTransactions(txs);
    } catch (e) {
      setTransactions([]);
      setTransactionsError(e.message || "거래 내역을 불러오지 못했습니다");
    } finally {
      setTransactionsLoading(false);
    }
  };

  const loadCandidates = async () => {
    setCandidatesLoading(true);
    setCandidatesError("");
    try {
      setCandidates((await fetchWeighingCandidates(id)) ?? []);
    } catch (e) {
      setCandidates([]);
      setCandidatesError(e.message || "연결할 거래를 불러오지 못했습니다");
    } finally {
      setCandidatesLoading(false);
    }
  };

  const loadTransactionStatistics = async () => {
    setStatisticsLoading(true);
    setStatisticsError("");
    try {
      const statistics = await fetchTransactionStatistics(id);
      setTransactionStatistics(statistics);
    } catch (e) {
      setTransactionStatistics(null);
      setStatisticsError(e.message || "거래 통계를 불러오지 못했습니다");
    } finally {
      setStatisticsLoading(false);
    }
  };

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      try {
        const d = await fetchContractDetail(id);
        if (!alive) return;
        setDetail(d);
        await loadPrices();
      } catch {
        if (alive) setDetail(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleTabChange = (nextTab) => {
    if (nextTab === activeTab) return;

    setActiveTab(nextTab);
    if (nextTab === "price") {
      loadPrices();
      return;
    }
    Promise.all([loadTransactions(), loadTransactionStatistics()]);
  };

  const isExport = detail?.tradeType === "EXPORT";
  const currency = isExport ? "USD" : "원";
  const unitSuffix = isExport ? "ton" : "kg";
  const unitHint = `${currency}/${unitSuffix}`;

  const contractVM = detail
    ? {
        contractId: detail.contractId,
        name: detail.contractName,
        contractNo: detail.contractNo,
        ownerLabel: labelOf(ENUM_GROUPS.OWNER_COMPANY, detail.ownerCompany),
        status: labelOf(ENUM_GROUPS.CONTRACT_STATUS, detail.status),
        statusValue: detail.status,
        company: detail.customerName ?? "",
        startDate: detail.startDate,
        endDate: detail.endDate,
        contractQuantity: detail.contractQuantity,
        memo: detail.memo,
      }
    : null;

  // 컬럼(단가) 정의
  const columns = useMemo(
    () =>
      contractPrices.map((price) => ({
        priceId: price.priceId,
        priceType: price.priceType,
        label:
          (enums[ENUM_GROUPS.PRICE_TYPE] ?? []).find(
            (option) => option.value === price.priceType
          )?.label ?? price.priceType,
        unitHint:
          price.currency && price.unit
            ? `${price.currency === "KRW" ? "원" : price.currency}/${price.unit === "TON" ? "ton" : "kg"}`
            : "",
      })),
    [contractPrices, enums]
  );

  const rows = useMemo(() => {
    const rowMap = new Map();
    (detail?.items ?? []).forEach((item) => {
      rowMap.set(item.itemId, {
        itemId: item.itemId,
        itemName: item.itemName,
        primary: item.primary,
        cells: {},
      });
    });
    contractPrices.forEach((price) => {
      (price.items ?? []).forEach((item) => {
        const row = rowMap.get(item.itemId) ?? {
          itemId: item.itemId,
          itemName: item.itemName,
          primary: item.primary,
          cells: {},
        };
        row.cells[price.priceId] = {
          rate: item.rate,
          premium: item.premium,
          unitPrice: item.finalUnitPrice,
        };
        rowMap.set(item.itemId, row);
      });
    });
    return [...rowMap.values()];
  }, [contractPrices, detail]);

  // 단가별 기간 줄 (확정 여부·기준 LME/환율)
  const priceLines = useMemo(
    () =>
      contractPrices.map((price) => ({
        priceId: price.priceId,
        priceType: price.priceType,
        label:
          (enums[ENUM_GROUPS.PRICE_TYPE] ?? []).find(
            (option) => option.value === price.priceType
          )?.label ?? price.priceType,
        periodStart: price.periodStart,
        periodEnd: price.periodEnd,
        priceSource: price.priceSource,
        calcMethod: price.calcMethod,
        fixedUnitPrice: price.priceSource === "FIXED" ? price.baseUnitPrice : null,
        confirmed: !!price.confirmedAt,
        avgLme: price.avgLmePrice,
        avgExchange: price.avgExchange,
        items: (price.items ?? []).map((item) => ({
          itemId: item.itemId,
          itemName: item.itemName,
          rate: item.rate,
          premium: item.premium,
        })),
      })),
    [contractPrices, enums]
  );

  // 원화 환산 계산기 기본값 — 확정가의 대표 품목 단가 + 확정가 평균 환율
  const krwDefaults = useMemo(() => {
    const confirmedColumn = columns.find((col) => col.label === "확정가");
    const confirmedPrice = contractPrices.find((p) => p.priceId === confirmedColumn?.priceId);
    const priceItems = confirmedPrice?.items ?? [];
    const primaryItemId = (detail?.items ?? []).find((item) => item.primary)?.itemId;
    const targetItem = priceItems.find((item) => item.itemId === primaryItemId) ?? priceItems[0];
    return {
      unitPrice: toRoundedInput(targetItem?.finalUnitPrice),
      exchange: toRoundedInput(confirmedPrice?.avgExchange),
    };
  }, [columns, contractPrices, detail]);

  const krwUnitPrice = krwOverride.unitPrice ?? krwDefaults.unitPrice;
  const krwExchange = krwOverride.exchange ?? krwDefaults.exchange;

  const handleKrwChange = (field, value) =>
    setKrwOverride((current) => ({ ...current, [field]: value }));

  // 거래 단가유형 옵션 — 계약에 등록된 유형 + 거래 전용 정산가
  const txPriceTypeOptions = useMemo(
    () => {
      const options = columns
        .filter((c) => c.priceType !== "SETTLEMENT")
        .filter((c, i, arr) => arr.findIndex((x) => x.priceType === c.priceType) === i)
        .map((c) => ({ value: c.priceType, label: c.label }));
      const settlement = (enums[ENUM_GROUPS.PRICE_TYPE] ?? []).find(
        (option) => option.value === "SETTLEMENT"
      );
      return settlement ? [...options, settlement] : options;
    },
    [columns, enums]
  );

  // 품목 × 단가유형 → 산정단가(unitPrice) 조회맵
  const unitPriceMap = useMemo(() => {
    const map = {};
    contractPrices.forEach((price) => {
      (price.items ?? []).forEach((item) => {
        if (!map[item.itemId]) map[item.itemId] = {};
        map[item.itemId][price.priceType] = item.finalUnitPrice;
      });
    });
    return map;
  }, [contractPrices]);

  const derivedUnitPrice =
    txForm.itemId && txForm.priceType ? unitPriceMap[txForm.itemId]?.[txForm.priceType] : undefined;

  // 마지막 거래 선택 시 품목·수량을 기준으로 정산가 미리보기
  useEffect(() => {
    const quantity = Number(txForm.quantity);
    if (!txForm.finalSettlement || !txForm.itemId || !Number.isFinite(quantity) || quantity <= 0) {
      setSettlementPreview(null);
      setSettlementCalculating(false);
      setSettlementError("");
      return undefined;
    }

    setSettlementPreview(null);
    setSettlementCalculating(true);
    setSettlementError("");
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const result = await calculateSettlement(id, {
          itemId: Number(txForm.itemId),
          quantity,
        });
        if (alive) setSettlementPreview(result);
      } catch (e) {
        if (!alive) return;
        setSettlementPreview(null);
        setSettlementError(e.message || "정산가를 계산하지 못했습니다");
      } finally {
        if (alive) setSettlementCalculating(false);
      }
    }, 300);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [id, txForm.finalSettlement, txForm.itemId, txForm.quantity]);

  const itemNameById = useMemo(() => {
    const map = {};
    (detail?.items ?? []).forEach((it) => (map[it.itemId] = it.itemName));
    return map;
  }, [detail]);

  const txVM = useMemo(
    () => {
      const hasFinalSettlement =
        transactionStatistics?.hasFinalSettlement ??
        transactions.some((transaction) => transaction.isFinalSettlement);

      return transactions.map((t) => {
        // 결제상태는 서버가 정한다 — 연결된 계약 거래는 거래의 결제상태, 아니면 결제 정보 유무
        const linked = t.weighingTransactionId != null;
        const paid = t.paymentStatus === "PAID";
        const settlement = !!(t.isFinalSettlement || t.priceType === "SETTLEMENT");
        const generalTransactionLocked = !settlement && hasFinalSettlement;
        // 결제가 등록된 마지막 정산 거래는 서버에서 수정 불가(400) — 결제 정보 수정만 가능
        const paidSettlementLocked = settlement && paid;
        // 연결 조건이 깨진 거래는 결제 완료 전 입금 등록이 막힌다
        const paymentBlocked = linked && !paid && !!t.linkIssue;
        return {
          ...t,
          isFinalSettlement: settlement,
          itemName: itemNameById[t.itemId] ?? "-",
          priceTypeLabel: labelOf(ENUM_GROUPS.PRICE_TYPE, t.priceType),
          linked,
          paid,
          hasPaymentInfo: t.paidCurrency != null,
          deletable: !paid && !generalTransactionLocked,
          deleteBlockedReason: paid
            ? linked
              ? "결제 완료된 거래와 연결된 계약 거래는 삭제할 수 없습니다"
              : "결제가 완료된 거래는 삭제할 수 없습니다"
            : generalTransactionLocked
              ? "마지막 정산 거래가 있어 일반 거래는 삭제할 수 없습니다"
              : "",
          editable: !paidSettlementLocked,
          editBlockedReason: paidSettlementLocked
            ? "결제 정보가 등록된 마지막 정산 거래는 수정할 수 없습니다."
            : "",
          paymentEditable: !paymentBlocked,
          paymentBlockedReason: paymentBlocked ? t.linkIssue : "",
          revertable: linked && t.paymentStatus !== "UNPAID",
        };
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [transactions, itemNameById, transactionStatistics]
  );

  // 마지막 정산 거래 수정 시 — 해당 거래를 제외(transactionId)하고 수정 수량으로 정산가 재계산
  const editingSettlementTx = txVM.find(
    (t) => t.transactionId === expandedEditId && t.isFinalSettlement
  );
  useEffect(() => {
    const quantity = Number(editSettlementQuantity);
    if (!editingSettlementTx || !Number.isFinite(quantity) || quantity <= 0) {
      setEditSettlementPreview(null);
      setEditSettlementCalculating(false);
      setEditSettlementError("");
      return undefined;
    }

    setEditSettlementPreview(null);
    setEditSettlementCalculating(true);
    setEditSettlementError("");
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const result = await calculateSettlement(id, {
          itemId: editingSettlementTx.itemId,
          quantity,
          transactionId: editingSettlementTx.transactionId,
        });
        if (alive) setEditSettlementPreview(result);
      } catch (e) {
        if (!alive) return;
        setEditSettlementPreview(null);
        setEditSettlementError(e.message || "정산가를 계산하지 못했습니다");
      } finally {
        if (alive) setEditSettlementCalculating(false);
      }
    }, 300);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, editingSettlementTx?.transactionId, editingSettlementTx?.itemId, editSettlementQuantity]);

  // ── 거래 등록 ──
  const handleTxFormChange = (field, value) => {
    if (["quantity", "paidAmount", "paidForeign", "paidExchange"].includes(field) && value !== "" && Number(value) < 0)
      return;
    if (field === "source" && value === "WEIGHING") loadCandidates();
    setTxForm((prev) => {
      if (field === "source") {
        // 입력 방식을 바꾸면 거래에서 가져온 값과 결제 입력을 비운다
        return {
          ...prev,
          source: value,
          weighingTransactionId: "",
          itemId: "",
          quantity: "",
          date: getLocalDateString(),
          withPayment: false,
        };
      }
      if (field === "weighingTransactionId") {
        // 거래를 고르면 계약 품목·수량·납품일을 그 거래에서 가져온다
        const candidate = candidates.find((c) => String(c.weighingTransactionId) === String(value));
        if (!candidate || candidate.linkIssue) return prev;
        return {
          ...prev,
          weighingTransactionId: String(candidate.weighingTransactionId),
          itemId: String(candidate.contractItemId),
          quantity: String(candidate.totalQuantityKg),
          date: candidate.transactionDate,
        };
      }
      if (field === "priceType") {
        let finalSettlement = prev.finalSettlement;
        if (value === "SETTLEMENT") finalSettlement = true;
        else if (prev.priceType === "SETTLEMENT") finalSettlement = false;
        return {
          ...prev,
          priceType: value,
          finalSettlement,
        };
      }
      if (field === "finalSettlement") {
        let priceType = prev.priceType;
        if (value) priceType = "SETTLEMENT";
        else if (prev.priceType === "SETTLEMENT") priceType = "";
        return {
          ...prev,
          finalSettlement: value,
          priceType,
        };
      }
      if (field === "withPayment" && value && !prev.paidDate) {
        return { ...prev, withPayment: true, paidDate: getLocalDateString() };
      }
      return { ...prev, [field]: value };
    });
  };

  const handleSubmitTransaction = async () => {
    if (submittingTx) return;
    const linked = txForm.source === "WEIGHING";
    if (linked && !txForm.weighingTransactionId) {
      showToast("error", "연결할 거래를 선택하세요");
      return;
    }
    if (!txForm.date || !txForm.itemId || !txForm.priceType || txForm.quantity === "") {
      showToast("error", "납품일·품목·단가유형·수량을 모두 입력하세요");
      return;
    }
    if (txForm.finalSettlement && !settlementPreview) {
      showToast("error", settlementError || "정산가 계산 결과를 확인하세요");
      return;
    }
    // 일반 거래는 산정단가 필요 (마지막 정산은 서버가 계산)
    if (!txForm.finalSettlement && (derivedUnitPrice == null)) {
      showToast("error", "선택한 품목·단가유형의 산정단가가 아직 없습니다");
      return;
    }
    // 거래와 연결하면 수량·납품일은 서버가 거래에서 가져오고, 입금은 등록 후 따로 입력한다
    const body = linked
      ? {
          itemId: Number(txForm.itemId),
          weighingTransactionId: Number(txForm.weighingTransactionId),
          priceType: txForm.priceType,
          isFinalSettlement: txForm.finalSettlement || undefined,
          unitPrice: txForm.finalSettlement ? undefined : Number(derivedUnitPrice),
        }
      : {
          itemId: Number(txForm.itemId),
          transactionDate: txForm.date,
          quantity: Number(txForm.quantity),
          priceType: txForm.priceType,
          isFinalSettlement: txForm.finalSettlement || undefined,
          unitPrice: txForm.finalSettlement ? undefined : Number(derivedUnitPrice),
        };
    if (!linked && txForm.withPayment) {
      body.paidCurrency = isExport ? "USD" : "KRW";
      body.paidAmount = numOrUndef(txForm.paidAmount);
      body.paidDate = txForm.paidDate || undefined;
      body.paymentMemo = txForm.paymentMemo || undefined;
      if (isExport) {
        body.paidForeign = numOrUndef(txForm.paidForeign);
        body.paidExchange = numOrUndef(txForm.paidExchange);
      }
    }
    setSubmittingTx(true);
    try {
      await createTransaction(id, body);
      await Promise.all([loadTransactions(), loadTransactionStatistics()]);
      setTxForm(emptyTxForm());
      setTxFormOpen(false);
      showToast("success", "거래가 등록되었습니다");
    } catch (e) {
      showToast("error", e.message || "거래 등록에 실패했습니다");
    } finally {
      setSubmittingTx(false);
    }
  };

  // ── 기존 거래 결제 등록·수정 ──
  const handleSavePayment = async (transactionId, body) => {
    if (submittingPaymentId) return;
    setSubmittingPaymentId(transactionId);
    try {
      await updateTransactionPayment(id, transactionId, body);
      await Promise.all([loadTransactions(), loadTransactionStatistics()]);
      setExpandedPaymentId(null);
      showToast("success", "결제 정보가 저장되었습니다");
    } catch (e) {
      showToast("error", e.message || "결제 정보 저장에 실패했습니다");
    } finally {
      setSubmittingPaymentId(null);
    }
  };

  // ── 기존 거래 내용 수정 ──
  const handleUpdateTransaction = async (transactionId, body) => {
    if (submittingEditId) return;
    setSubmittingEditId(transactionId);
    try {
      await updateTransaction(id, transactionId, body);
      await Promise.all([loadTransactions(), loadTransactionStatistics()]);
      setExpandedEditId(null);
      showToast("success", "거래 내역이 수정되었습니다");
    } catch (e) {
      showToast("error", e.message || "거래 내역 수정에 실패했습니다");
    } finally {
      setSubmittingEditId(null);
    }
  };

  // ── 기존 거래 삭제 ──
  const handleDeleteTransaction = async () => {
    if (!deleteTransactionId || deletingTransactionId) return;
    const transaction = txVM.find((tx) => tx.transactionId === deleteTransactionId);
    if (!transaction?.deletable) {
      showToast("error", transaction?.deleteBlockedReason || "삭제할 수 없는 거래입니다");
      setDeleteTransactionId(null);
      return;
    }

    setDeletingTransactionId(deleteTransactionId);
    try {
      await deleteTransaction(id, deleteTransactionId);
      await Promise.all([loadTransactions(), loadTransactionStatistics()]);
      setExpandedPaymentId(null);
      setExpandedEditId(null);
      setDeleteTransactionId(null);
      showToast("success", "거래 내역이 삭제되었습니다");
    } catch (e) {
      showToast("error", e.message || "거래 내역 삭제에 실패했습니다");
      setDeleteTransactionId(null);
    } finally {
      setDeletingTransactionId(null);
    }
  };

  // ── 연결된 거래의 결제 되돌리기 ──
  const handleRevertPayment = async () => {
    if (!revertTransactionId || revertingTransactionId) return;
    const transaction = txVM.find((tx) => tx.transactionId === revertTransactionId);
    if (!transaction?.revertable) {
      setRevertTransactionId(null);
      return;
    }
    setRevertingTransactionId(revertTransactionId);
    try {
      await revertWeighingPayment(transaction.weighingTransactionId);
      await Promise.all([loadTransactions(), loadTransactionStatistics()]);
      setRevertTransactionId(null);
      showToast("success", "결제상태를 미결제로 되돌렸습니다");
    } catch (e) {
      showToast("error", e.message || "결제상태를 되돌리지 못했습니다");
      setRevertTransactionId(null);
    } finally {
      setRevertingTransactionId(null);
    }
  };

  // ── 단가 확정 ──
  const handleConfirmPrice = async (priceId) => {
    if (confirmingId) return;
    setConfirmingId(priceId);
    try {
      await confirmPrice(priceId);
      await loadPrices();
      showToast("success", "단가가 확정되었습니다");
    } catch (e) {
      showToast("error", e.message || "단가 확정에 실패했습니다");
    } finally {
      setConfirmingId(null);
    }
  };

  // ── 단가 재계산 ──
  const handleRecalcPrice = async (priceId) => {
    if (recalculatingId) return;
    setRecalculatingId(priceId);
    try {
      await recalcPrice(priceId);
      await loadPrices();
      showToast("success", "단가가 재계산되었습니다");
    } catch (e) {
      showToast("error", e.message || "단가 재계산에 실패했습니다");
    } finally {
      setRecalculatingId(null);
    }
  };

  // ── 미확정 단가 수정 ──
  const handleOpenPriceEdit = (priceId) => {
    if (updatingPriceId) return;
    if (priceEditForm?.priceId === priceId) {
      setPriceEditForm(null);
      return;
    }
    const price = contractPrices.find((item) => item.priceId === priceId);
    if (!price || price.confirmedAt) return;
    setPriceCreateForm(null);
    setPriceEditForm({
      priceId,
      priceSource: price.priceSource,
      calcMethod: price.calcMethod ?? "",
      periodStart: price.periodStart ?? "",
      periodEnd: price.periodEnd ?? "",
      fixedUnitPrice: price.priceSource === "FIXED" ? String(price.baseUnitPrice ?? "") : "",
      items: (price.items ?? []).map((item) => ({
        itemId: item.itemId,
        itemName: item.itemName,
        rate: String(item.rate ?? ""),
        premium: String(item.premium ?? "0"),
      })),
    });
  };

  const handlePriceEditChange = (field, value) => {
    setPriceEditForm((current) => (current ? { ...current, [field]: value } : current));
  };

  const handlePriceItemChange = (itemId, field, value) => {
    setPriceEditForm((current) =>
      current
        ? {
            ...current,
            items: current.items.map((item) =>
              item.itemId === itemId ? { ...item, [field]: value } : item
            ),
          }
        : current
    );
  };

  // 단가 수정·추가 폼 공통 검증 — 오류 메시지 반환 (없으면 "")
  const validatePriceForm = (form) => {
    const isCalculated = form.priceSource === "CALCULATED";
    if (!form.calcMethod) return "계산식을 선택해 주세요";
    if (isCalculated && !form.periodStart) return "계산 단가는 산정 시작일을 입력해 주세요";
    if (isCalculated && form.periodEnd && form.periodEnd < form.periodStart)
      return "산정 종료일은 시작일보다 빠를 수 없습니다";
    if (!isCalculated && form.fixedUnitPrice === "") return "고정 단가를 입력해 주세요";
    if (form.items.some((item) => item.rate === "")) return "모든 품목의 요율을 입력해 주세요";
    return "";
  };

  // 단가 수정·추가 폼 공통 요청 본문 (priceType 제외)
  const toPriceBody = (form) => {
    const isCalculated = form.priceSource === "CALCULATED";
    return {
      priceSource: form.priceSource,
      calcMethod: form.calcMethod,
      periodStart: isCalculated ? form.periodStart : null,
      periodEnd: isCalculated && form.periodEnd ? form.periodEnd : null,
      fixedUnitPrice: isCalculated ? null : Number(form.fixedUnitPrice),
      items: form.items.map((item) => ({
        itemId: item.itemId,
        rate: Number(item.rate),
        premium: item.premium === "" ? 0 : Number(item.premium),
      })),
    };
  };

  const handleUpdatePrice = async () => {
    if (!priceEditForm || updatingPriceId) return;
    const validationError = validatePriceForm(priceEditForm);
    if (validationError) {
      showToast("error", validationError);
      return;
    }

    setUpdatingPriceId(priceEditForm.priceId);
    try {
      const response = await updateContractPrice(
        id,
        priceEditForm.priceId,
        toPriceBody(priceEditForm)
      );
      await loadPrices();
      setPriceEditForm(null);
      showToast("success", response?.message || "단가가 수정되고 재계산되었습니다");
    } catch (e) {
      showToast("error", e.message || "단가 수정에 실패했습니다");
    } finally {
      setUpdatingPriceId(null);
    }
  };

  // ── 단가 추가 ──
  const handleOpenPriceCreate = () => {
    if (creatingPrice) return;
    if (priceCreateForm) {
      setPriceCreateForm(null);
      return;
    }
    setPriceEditForm(null);
    // 생략한 품목도 서버에서 요율 1·프리미엄 0 으로 등록되므로 같은 기본값으로 채운다
    setPriceCreateForm({
      priceType: "",
      priceSource: "CALCULATED",
      calcMethod: isExport ? "EXPORT_STANDARD" : "",
      periodStart: "",
      periodEnd: "",
      fixedUnitPrice: "",
      items: (detail?.items ?? []).map((item) => ({
        itemId: item.itemId,
        itemName: item.itemName,
        rate: "1",
        premium: "0",
      })),
    });
  };

  const handlePriceCreateChange = (field, value) => {
    setPriceCreateForm((current) => (current ? { ...current, [field]: value } : current));
  };

  const handlePriceCreateItemChange = (itemId, field, value) => {
    setPriceCreateForm((current) =>
      current
        ? {
            ...current,
            items: current.items.map((item) =>
              item.itemId === itemId ? { ...item, [field]: value } : item
            ),
          }
        : current
    );
  };

  const handleCreatePrice = async () => {
    if (!priceCreateForm || creatingPrice) return;
    if (!priceCreateForm.priceType) {
      showToast("error", "단가 종류를 선택해 주세요");
      return;
    }
    const validationError = validatePriceForm(priceCreateForm);
    if (validationError) {
      showToast("error", validationError);
      return;
    }

    setCreatingPrice(true);
    try {
      const response = await createContractPrice(id, {
        priceType: priceCreateForm.priceType,
        ...toPriceBody(priceCreateForm),
      });
      await loadPrices();
      setPriceCreateForm(null);
      showToast("success", response?.message || "단가가 추가되고 계산되었습니다");
    } catch (e) {
      showToast("error", e.message || "단가 추가에 실패했습니다");
    } finally {
      setCreatingPrice(false);
    }
  };

  // ── 계약 진행 상태 변경 ──
  const handleStatusChange = async (status) => {
    if (statusUpdating || !detail || status === detail.status) return;
    setStatusUpdating(true);
    try {
      const response = await updateContractStatus(id, status);
      setDetail((current) => (current ? { ...current, status } : current));
      showToast("success", response?.message || "계약 상태가 변경되었습니다");
    } catch (e) {
      showToast("error", e.message || "계약 상태 변경에 실패했습니다");
    } finally {
      setStatusUpdating(false);
    }
  };

  // ── 삭제 ──
  const handleConfirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteContract(id);
      setDeleteModalOpen(false);
      showToast("success", "삭제되었습니다");
      setTimeout(() => navigate("/contract"), 500);
    } catch (e) {
      showToast("error", e.message || "삭제에 실패했습니다");
      setDeleteModalOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return {
    loading,
    contract: contractVM,
    header: {
      contract: contractVM,
      onEdit: () => navigate(`/contract/${id}/edit`),
      onDelete: () => setDeleteModalOpen(true),
      onBack: () => navigate("/contract"),
      statusOptions: enums[ENUM_GROUPS.CONTRACT_STATUS] ?? [],
      statusUpdating,
      onStatusChange: handleStatusChange,
    },
    tabs: { activeTab, onTabChange: handleTabChange },
    priceTab: {
      loading: pricesLoading,
      error: pricesError,
      rows,
      columns,
      priceLines,
      onConfirm: handleConfirmPrice,
      confirmingId,
      onRecalc: handleRecalcPrice,
      recalculatingId,
      editForm: priceEditForm,
      sourceOptions: enums[ENUM_GROUPS.PRICE_SOURCE] ?? [],
      calcMethodOptions: enums[ENUM_GROUPS.CALC_METHOD] ?? [],
      updatingPriceId,
      onEdit: handleOpenPriceEdit,
      onEditChange: handlePriceEditChange,
      onItemChange: handlePriceItemChange,
      onEditSubmit: handleUpdatePrice,
      onEditCancel: () => setPriceEditForm(null),
      createForm: priceCreateForm,
      priceTypeOptions: enums[ENUM_GROUPS.PRICE_TYPE] ?? [],
      creatingPrice,
      onCreateOpen: handleOpenPriceCreate,
      onCreateChange: handlePriceCreateChange,
      onCreateItemChange: handlePriceCreateItemChange,
      onCreateSubmit: handleCreatePrice,
      onCreateCancel: () => setPriceCreateForm(null),
      // 수출 계약만 원화 환산 계산기 노출 + 품목 단가 클릭 시 계산기 단가로 입력
      onUnitPriceClick: isExport
        ? (unitPrice) => handleKrwChange("unitPrice", toRoundedInput(unitPrice))
        : undefined,
      krwConverter: isExport
        ? {
            unitPrice: krwUnitPrice,
            exchange: krwExchange,
            result: toKrwPerKg(krwUnitPrice, krwExchange),
            onChange: handleKrwChange,
          }
        : null,
    },
    txTab: {
      loading: transactionsLoading,
      error: transactionsError,
      transactions: txVM,
      isExport,
      unitHint,
      statistics: {
        data: transactionStatistics,
        loading: statisticsLoading,
        error: statisticsError,
        contractCompleted: detail?.status === "COMPLETED",
      },
      form: {
        open: txFormOpen,
        onToggle: () => {
          if (!txFormOpen && txForm.source === "WEIGHING") loadCandidates();
          setTxFormOpen((v) => !v);
        },
        values: txForm,
        candidates: {
          list: candidates,
          loading: candidatesLoading,
          error: candidatesError,
          onReload: loadCandidates,
        },
        onChange: handleTxFormChange,
        itemOptions: detail?.items ?? [],
        priceTypeOptions: txPriceTypeOptions,
        derivedUnitPrice,
        settlementPreview,
        settlementCalculating,
        settlementError,
        submitting: submittingTx,
        onSubmit: handleSubmitTransaction,
      },
      payment: {
        expandedId: expandedPaymentId,
        onToggle: (transactionId) => {
          const transaction = txVM.find((tx) => tx.transactionId === transactionId);
          if (expandedPaymentId !== transactionId && transaction && !transaction.paymentEditable) {
            showToast("error", transaction.paymentBlockedReason || "입금을 등록할 수 없는 거래입니다");
            return;
          }
          setExpandedEditId(null);
          setExpandedPaymentId((current) => (current === transactionId ? null : transactionId));
        },
        submittingId: submittingPaymentId,
        onSave: handleSavePayment,
        revertingId: revertingTransactionId,
        onRevert: (transactionId) => setRevertTransactionId(transactionId),
      },
      edit: {
        expandedId: expandedEditId,
        onToggle: (transactionId) => {
          const transaction = txVM.find((tx) => tx.transactionId === transactionId);
          if (expandedEditId !== transactionId && transaction && !transaction.editable) {
            showToast("error", transaction.editBlockedReason || "수정할 수 없는 거래입니다");
            return;
          }
          setExpandedPaymentId(null);
          setEditSettlementQuantity(
            expandedEditId === transactionId ? "" : String(transaction?.quantity ?? "")
          );
          setExpandedEditId((current) => (current === transactionId ? null : transactionId));
        },
        submittingId: submittingEditId,
        onSave: handleUpdateTransaction,
        itemOptions: detail?.items ?? [],
        priceTypeOptions: txPriceTypeOptions,
        // 마지막 정산 거래 수량 변경 → 정산가 재계산 미리보기
        onQuantityChange: setEditSettlementQuantity,
        settlementPreview: editSettlementPreview,
        settlementCalculating: editSettlementCalculating,
        settlementError: editSettlementError,
      },
      remove: {
        deletingId: deletingTransactionId,
        onOpen: (transactionId) => {
          const transaction = txVM.find((tx) => tx.transactionId === transactionId);
          if (!transaction?.deletable) {
            showToast("error", transaction?.deleteBlockedReason || "삭제할 수 없는 거래입니다");
            return;
          }
          setDeleteTransactionId(transactionId);
        },
      },
    },
    transactionDeleteModal: {
      open: deleteTransactionId != null,
      onConfirm: handleDeleteTransaction,
      onCancel: () => {
        if (!deletingTransactionId) setDeleteTransactionId(null);
      },
    },
    revertPaymentModal: {
      open: revertTransactionId != null,
      onConfirm: handleRevertPayment,
      onCancel: () => {
        if (!revertingTransactionId) setRevertTransactionId(null);
      },
    },
    deleteModal: {
      open: deleteModalOpen,
      onConfirm: handleConfirmDelete,
      onCancel: () => setDeleteModalOpen(false),
    },
    toast,
  };
}
