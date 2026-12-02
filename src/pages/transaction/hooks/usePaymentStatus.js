import { useEffect, useState } from "react";
import { useConfirm } from "../../../hooks/useConfirm";
import { useToast } from "../../contract/hooks/useToast";
import { createTradePlan, deleteTradePlan, fetchPaymentStatus, fetchTradePlans, updateTradePlan } from "../api/transactionApi";
import { deletedMessageOf } from "../constants";
import { renderPaymentStatusImage } from "../utils/paymentStatusImage";
import { useTransactionDetailModal } from "./useTransactionDetailModal";

function useStatusData(fetchData, ownerCompany, revision) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    let current = true;
    fetchData(ownerCompany)
      .then((data) => {
        const result = Array.isArray(data) ? { rows: data } : data;
        if (current) setResult({ ...result, revision, loadedAt: new Date() });
      })
      .catch(() => {
        if (current) setResult({ revision, failed: true });
      });

    return () => {
      current = false;
    };
  }, [fetchData, ownerCompany, revision]);

  return result?.revision === revision ? result : null;
}

export function usePaymentStatus() {
  const [ownerCompany, setOwnerCompany] = useState("");
  const [revision, setRevision] = useState(0);
  const [detailId, setDetailId] = useState(null);
  const [planEditor, setPlanEditor] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [deletingPlan, setDeletingPlan] = useState(false);
  const [planError, setPlanError] = useState("");
  const [copyingImage, setCopyingImage] = useState(false);
  // 이미지에 넣을 표. 비어 있으면 네 표를 모두 넣는다.
  const [imageTableKeys, setImageTableKeys] = useState([]);
  const { confirm, confirmModal: deletePlanConfirm } = useConfirm();
  const { toast, showToast } = useToast();
  const planBusy = savingPlan || deletingPlan || deletePlanConfirm.open;
  const refresh = () => setRevision((current) => current + 1);
  const payments = useStatusData(fetchPaymentStatus, ownerCompany, revision);
  const plans = useStatusData(fetchTradePlans, ownerCompany, revision);
  const detailModal = useTransactionDetailModal(detailId, refresh, (result) => {
    setDetailId(null);
    showToast("success", deletedMessageOf(result));
  });

  const submitPlan = async (event) => {
    if (!planEditor || planBusy) return;
    const { direction, plan } = planEditor;
    const formData = new FormData(event.currentTarget);
    const { ownerCompany: selectedOwner, ...fields } = Object.fromEntries(
      [...formData].map(([key, value]) => [key, value.trim() || null])
    );
    if (!Object.values(fields).some(Boolean)) {
      setPlanError("날짜, 거래처, 수량, 단가, 비고 중 하나 이상 입력해 주세요.");
      return;
    }

    setSavingPlan(true);
    setPlanError("");
    try {
      const body = { ...fields, ownerCompany: selectedOwner, tradeDirection: direction };
      if (plan) await updateTradePlan(plan.planId, body);
      else await createTradePlan(body);
      // 현재 필터에서 저장한 내역이 숨겨질 경우 전체 자사로 돌아간다.
      setOwnerCompany((current) => current === selectedOwner ? current : "");
      setPlanEditor(null);
      refresh();
      showToast("success", plan ? "예정 내역을 수정했습니다." : "예정 내역을 등록했습니다.");
    } catch (error) {
      setPlanError(error.message || "예정 내역을 저장하지 못했습니다.");
    } finally {
      setSavingPlan(false);
    }
  };

  const removePlan = async () => {
    const plan = planEditor?.plan;
    if (!plan || planBusy) return;
    const confirmed = await confirm({
      title: "예정 내역 삭제",
      message: plan.counterparty ? `${plan.counterparty} 예정 내역을 삭제할까요?` : "이 예정 내역을 삭제할까요?",
      confirmLabel: "삭제",
      cancelLabel: "취소",
      danger: true,
    });
    if (!confirmed) return;

    setDeletingPlan(true);
    setPlanError("");
    try {
      await deleteTradePlan(plan.planId);
      setPlanEditor(null);
      refresh();
      showToast("success", "예정 내역을 삭제했습니다.");
    } catch (error) {
      setPlanError(error.message || "예정 내역을 삭제하지 못했습니다.");
    } finally {
      setDeletingPlan(false);
    }
  };

  // 클립보드에 이미지를 쓸 수 없는 환경(HTTP 접속, 미지원 브라우저)에서는 PNG 파일로 내려받는다.
  const copyImage = async () => {
    if (!payments?.rows || payments.failed || copyingImage) return;
    setCopyingImage(true);
    try {
      const blob = await renderPaymentStatusImage({
        payments,
        plans: plans?.failed ? null : plans,
        selectedKeys: imageTableKeys,
      });
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        showToast("success", "결제 현황 이미지를 복사했습니다.");
      } catch {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `결제현황_${new Date().toISOString().slice(0, 10)}.png`;
        link.click();
        URL.revokeObjectURL(url);
        showToast("success", "이 브라우저에서는 복사할 수 없어 이미지 파일로 내려받았습니다.");
      }
      // 복사(또는 내려받기)가 끝나면 다음 복사를 위해 표 선택을 비운다.
      setImageTableKeys([]);
    } catch {
      showToast("error", "결제 현황 이미지를 만들지 못했습니다.");
    } finally {
      setCopyingImage(false);
    }
  };

  return {
    payments,
    plans,
    ownerCompany,
    onOwnerCompanyChange: (value) => {
      setOwnerCompany(value);
      refresh();
    },
    onRefresh: refresh,
    imageCopy: {
      disabled: !payments?.rows || payments.failed || copyingImage,
      copying: copyingImage,
      onCopy: copyImage,
      selectedKeys: imageTableKeys,
      onToggleTable: (key) => setImageTableKeys((current) =>
        current.includes(key) ? current.filter((selected) => selected !== key) : [...current, key]
      ),
    },
    onOpenDetail: setDetailId,
    detailModal: { ...detailModal, onClose: () => setDetailId(null) },
    onOpenPlan: (direction, plan = null) => {
      setPlanError("");
      setPlanEditor({ direction, plan });
    },
    planModal: {
      editor: planEditor,
      ownerCompany,
      saving: savingPlan,
      deleting: deletingPlan,
      busy: planBusy,
      error: planError,
      onSubmit: submitPlan,
      onDelete: removePlan,
      onClose: () => setPlanEditor(null),
    },
    deletePlanConfirm,
    toast,
  };
}
