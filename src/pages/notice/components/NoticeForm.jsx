import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../../components/Button";
import { useNoticeActions } from "../hooks/useNoticeActions";
import { useNoticeEditor } from "../hooks/useNoticeEditor";
import NoticeEditor from "./NoticeEditor";

export default function NoticeForm({ summary, html = "", imageError }) {
  const [title, setTitle] = useState(summary?.title ?? "");
  const editor = useNoticeEditor(html);
  const { save, pending, error } = useNoticeActions(summary?.noticeId);
  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      save(title, editor.readContent());
    }} className="space-y-4">
      <label className="grid gap-1.5 text-sm font-semibold text-slate-800">
        제목
        <input required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)}
          disabled={pending} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal focus:border-blue-400 focus:outline-none" />
      </label>
      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-slate-800">본문</p>
        {imageError && <p className="text-sm text-amber-800" role="status">일부 본문 이미지를 불러오지 못했습니다.</p>}
        <NoticeEditor editor={editor} disabled={pending} />
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button as={Link} to={summary ? `/notice/${summary.noticeId}` : "/notice"} variant="secondary">취소</Button>
        <Button type="submit" disabled={pending}>{pending ? "저장 중…" : summary ? "수정 저장" : "등록"}</Button>
      </div>
    </form>
  );
}
