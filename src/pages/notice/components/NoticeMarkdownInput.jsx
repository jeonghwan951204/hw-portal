import { useId } from "react";

export default function NoticeMarkdownInput({ editor, disabled }) {
  const inputId = useId();

  return (
    <div className="grid gap-3 p-3 md:grid-cols-2">
      <div className="min-w-0 space-y-1.5">
        <label htmlFor={inputId} className="block text-xs font-semibold text-slate-700">본문 입력</label>
        <textarea id={inputId} ref={editor.inputRef} value={editor.source}
          onChange={(event) => editor.setSource(event.target.value)}
          onPaste={editor.onPaste} onKeyDown={editor.onKeyDown} rows={14} disabled={disabled}
          placeholder={"일반 문장과 Markdown을 함께 입력하세요.\n\n예: **중요** 사항을 확인해 주세요."}
          className="block min-h-80 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm leading-6 focus:border-blue-400 focus:outline-none" />
      </div>
      <div className="min-w-0 space-y-1.5">
        <h2 className="text-xs font-semibold text-slate-700">미리보기</h2>
        <div className="min-h-80 rounded-lg border border-slate-200 bg-white p-3">
          {editor.previewHtml
            ? <div className="notice-content" dangerouslySetInnerHTML={{ __html: editor.previewHtml }} />
            : <p className="text-sm text-slate-500">입력한 내용이 여기에 표시됩니다.</p>}
        </div>
      </div>
    </div>
  );
}
