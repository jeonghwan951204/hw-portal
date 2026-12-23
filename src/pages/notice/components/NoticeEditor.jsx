import { useRef, useState } from "react";
import Button from "../../../components/Button";
import NoticeMarkdownInput from "./NoticeMarkdownInput";

const MARKDOWN_EXAMPLES = [
  ["## 제목2", "제목 2"],
  ["### 제목3", "제목 3"],
  ["**굵게**", "굵은 글씨"],
  ["*기울임*", "기울인 글씨"],
  ["- 항목", "글머리 목록"],
  ["1. 항목", "번호 목록"],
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
        <Button size="sm" variant="ghost" disabled={disabled}
          onClick={() => editor.formatSelection("**", "굵은 글씨")}>굵게</Button>
        <Button size="sm" variant="ghost" disabled={disabled}
          onClick={() => editor.formatSelection("*", "기울인 글씨")}>기울임</Button>
        <Button size="sm" variant="secondary" disabled={disabled} aria-expanded={tableOpen}
          onClick={() => setTableOpen((open) => !open)}>표 삽입</Button>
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
      <NoticeMarkdownInput editor={editor} disabled={disabled} />
      <div className="space-y-2 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        <h3 className="font-semibold text-slate-800">Markdown 문법</h3>
        <dl className="flex flex-wrap gap-x-5 gap-y-2">
          {MARKDOWN_EXAMPLES.map(([syntax, label]) => (
            <div key={syntax} className="flex items-center gap-2">
              <dt><code className="rounded bg-white px-1.5 py-0.5 text-slate-800">{syntax}</code></dt>
              <dd>{label}</dd>
            </div>
          ))}
        </dl>
        <p>목록의 다음 줄에서 <kbd>Tab</kbd>을 누르면 하위 항목이 되고, <kbd>Shift+Tab</kbd>을 누르면 한 단계 올라갑니다.</p>
        <details>
          <summary className="w-fit cursor-pointer font-medium text-blue-700">표 문법 예시</summary>
          <pre className="mt-1 w-fit max-w-full overflow-x-auto rounded bg-white px-2 py-1 text-slate-800"><code>{"| 품목 | 수량 |\n| --- | --- |\n| 구리 | 3 |"}</code></pre>
        </details>
        <p>이미지 JPG·PNG·GIF, 장당 3MB, 최대 5장</p>
        {editor.editorError && <p role="alert" className="text-red-700">{editor.editorError}</p>}
      </div>
    </div>
  );
}
