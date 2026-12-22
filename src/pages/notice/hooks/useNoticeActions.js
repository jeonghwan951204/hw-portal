import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useConfirm } from "../../../hooks/useConfirm";
import { deleteNotice, saveNotice } from "../api/noticesApi";

export function useNoticeActions(id) {
  const navigate = useNavigate();
  const { confirm, confirmModal } = useConfirm();
  const busyRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function run(action) {
    if (busyRef.current) return;
    busyRef.current = true;
    setPending(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(failure.message);
    } finally {
      busyRef.current = false;
      setPending(false);
    }
  }

  function save(title, { bodyHtml, files, hasContent }) {
    if (!title.trim() || !hasContent) {
      setError("제목과 본문을 입력해 주세요.");
      return;
    }
    if (bodyHtml.length > 100000) {
      setError("본문은 최대 100,000자까지 저장할 수 있습니다.");
      return;
    }
    return run(async () => {
      const result = await saveNotice(id, { title: title.trim(), bodyHtml }, files);
      navigate(`/notice/${result.noticeId}`, { replace: true });
    });
  }

  async function remove() {
    const accepted = await confirm({
      title: "공지사항 삭제",
      message: "공지사항과 본문 이미지를 삭제할까요?",
      confirmLabel: "삭제",
      danger: true,
    });
    if (accepted) await run(async () => {
      await deleteNotice(id);
      navigate("/notice", { replace: true });
    });
  }

  return { save, remove, pending, error, confirmModal };
}
