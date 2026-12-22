import { useRef, useState } from "react";
import Button from "../../../components/Button";

const FORMATS = [
  ["굵게", "bold"],
  ["기울임", "italic"],
  ["밑줄", "underline"],
  ["제목", "formatBlock", "h2"],
  ["본문", "formatBlock", "p"],
  ["글머리 기호", "insertUnorderedList"],
  ["번호 목록", "insertOrderedList"],
];

export default function NoticeEditor({ editor, disabled }) {
  const fileRef = useRef(null);
  const [tableOpen, setTableOpen] = useState(false);
  const [rows, setRows] = useState("3");
  const [columns, setColumns] = useState("3");
  const validTable = [rows, columns].every((value) => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 12);

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:border-blue-400">
      <div className="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50 p-2" role="group" aria-label="본문 서식">
        {FORMATS.map(([label, command, value]) => (
          <Button key={label} size="sm" variant="ghost" disabled={disabled} onMouseDown={(event) => event.preventDefault()}
            onClick={() => editor.command(command, value)}>{label}</Button>
        ))}
        <Button size="sm" variant="secondary" disabled={disabled} aria-expanded={tableOpen}
          onClick={() => setTableOpen((open) => !open)}>표 삽입</Button>
        <Button size="sm" variant="ghost" disabled={disabled} onMouseDown={(event) => event.preventDefault()}
          onClick={() => editor.removeTable()}>표 삭제</Button>
        <Button size="sm" variant="secondary" disabled={disabled} onClick={() => fileRef.current.click()}>이미지 삽입</Button>
        <input ref={fileRef} type="file" hidden multiple accept="image/jpeg,image/png,image/gif"
          onChange={(event) => {
            editor.insertImages(Array.from(event.target.files));
            event.target.value = "";
          }} />
      </div>
      {tableOpen && (
        <div className="flex flex-wrap items-end gap-3 border-b border-slate-200 bg-slate-50 p-3">
          <label className="grid gap-1 text-xs text-slate-700">
            행 수
            <input type="number" min="1" max="12" value={rows} onChange={(event) => setRows(event.target.value)}
              className="h-8 w-16 rounded border border-slate-300 bg-white px-2" />
          </label>
          <label className="grid gap-1 text-xs text-slate-700">
            열 수
            <input type="number" min="1" max="12" value={columns} onChange={(event) => setColumns(event.target.value)}
              className="h-8 w-16 rounded border border-slate-300 bg-white px-2" />
          </label>
          <Button size="sm" disabled={disabled || !validTable} onClick={() => {
            editor.insertTable(Number(rows), Number(columns));
            setTableOpen(false);
          }}>표 넣기</Button>
          <Button size="sm" variant="ghost" onClick={() => setTableOpen(false)}>닫기</Button>
        </div>
      )}
      <div ref={editor.editorRef} contentEditable={!disabled} role="textbox" aria-label="본문" aria-multiline="true"
        className="notice-content notice-editor min-h-72 px-4 py-3 outline-none"
        onBlur={editor.rememberSelection} onInput={editor.rememberSelection}
        onPointerUp={editor.rememberSelection} onKeyUp={editor.rememberSelection}
        onPaste={editor.onPaste} onDrop={(event) => event.preventDefault()} />
      <div className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
        JPG, PNG, GIF · 장당 3MB · 최대 5장
        {editor.editorError && <p role="alert" className="mt-1 text-red-700">{editor.editorError}</p>}
      </div>
    </div>
  );
}
