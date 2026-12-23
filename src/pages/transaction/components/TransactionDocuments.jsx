import { useId, useState } from "react";
import { createPortal } from "react-dom";
import Documents from "../../transport/components/Documents";
import Preview from "../../transport/components/Preview";
import { useTransactionDocuments } from "../hooks/useTransactionDocuments";

function DocumentCard({ title, files, batch, onUpload, onOpen, openingFileId, empty, openError, children }) {
  const titleId = useId();
  const [dragging, setDragging] = useState(false);
  const busy = Boolean(batch?.busy);

  const addFiles = fileList => onUpload?.(Array.from(fileList, file => ({ file })));
  const onDragOver = event => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = onUpload && !busy ? "copy" : "none";
    if (onUpload && !busy) setDragging(true);
  };

  return (
    <section aria-labelledby={titleId}
      onDragOver={onDragOver}
      onDragLeave={event => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }}
      onDrop={event => {
        event.preventDefault();
        setDragging(false);
        if (!busy) addFiles(event.dataTransfer.files);
      }}
      className={`w-fit min-w-0 max-w-full space-y-1 rounded-lg border px-3 py-2 text-xs ${dragging ? "border-blue-500 bg-blue-50" : "border-slate-200"}`}>
      <h4 id={titleId} className="flex flex-wrap items-baseline gap-x-2 font-bold text-slate-700">
        {title} <span className="text-[11px] font-semibold text-slate-500">필수</span>
      </h4>
      {files.length > 0 && (
        <ul>
          {files.map(file => (
            <li key={file.fileId}>
              <button type="button" onClick={() => onOpen(file)} disabled={openingFileId != null}
                className="rounded py-0.5 text-left font-semibold text-blue-600 underline decoration-blue-200 underline-offset-2 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 [overflow-wrap:anywhere]">
                {file.fileName}
              </button>
            </li>
          ))}
        </ul>
      )}
      {children}
      {empty && <p className="text-slate-500">등록된 문서 없음</p>}
      {openError && <p role="alert" className="max-w-52 text-red-600 [overflow-wrap:anywhere]">{openError}</p>}
      {onUpload && (
        <label className={`inline-flex rounded border border-dashed border-slate-300 px-2 py-1 font-semibold text-slate-600 focus-within:ring-2 focus-within:ring-blue-500 ${busy ? "opacity-60" : "cursor-pointer hover:border-blue-400 hover:bg-blue-50"}`}>
          <span aria-live="polite">{busy ? "업로드 중…" : "파일 선택"}</span>
          <input type="file" multiple disabled={busy} aria-label={`${title} 파일 선택`} className="sr-only"
            onChange={event => {
              addFiles(event.target.files);
              event.target.value = "";
            }} />
        </label>
      )}
      {batch?.failed.length > 0 && (
        <div role="alert" className="max-w-52 space-y-1 text-red-600 [overflow-wrap:anywhere]">
          <ul>
            {batch.failed.map(({ file, message }, index) => <li key={index}>{file.name} · {message}</li>)}
          </ul>
          {onUpload && (
            <button type="button" className="font-semibold underline" onClick={() => onUpload(batch.failed)}>
              실패한 파일 다시 시도
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export default function TransactionDocuments({ transactionId, direction, origin, status }) {
  const state = useTransactionDocuments(transactionId);
  const counterparty = direction === "PURCHASE" ? "매입처" : direction === "SALE" ? "매출처" : "거래처";
  const categories = [
    ["TAX_INVOICE", "전자세금계산서"],
    ["COUNTERPARTY_WEIGHING_SLIP", `${counterparty} 계근표`],
    ["TRANSPORT_CONFIRMATION", "운송확인증"],
    ["BANK_TRANSACTION_HISTORY", "입출금내역"],
  ];
  const canUpload = status !== "MERGED";

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-sm font-bold text-slate-700">거래 문서</h3>
        {canUpload && <p className="text-xs text-slate-500">파일을 해당 문서 칸에 끌어다 놓으세요.</p>}
        <button type="button" onClick={state.reload} className="ml-auto rounded px-1 text-xs text-slate-500 hover:text-slate-700">
          새로고침
        </button>
      </div>
      {state.loading && <p role="status" className="text-xs text-slate-500">거래 문서를 불러오는 중입니다.</p>}
      {state.listError && <p role="alert" className="text-xs text-red-600">{state.listError}</p>}
      <div className="flex flex-wrap items-start gap-2">
        {categories.map(([category, title]) => {
          const files = state.documents.filter(file => file.category === category);
          const linkedTransport = origin === "WEIGHING" && category === "TRANSPORT_CONFIRMATION";
          const showEmpty = files.length === 0 && !state.loading && !state.listError;
          return (
            <DocumentCard key={category} title={title} files={files} batch={state.batches[category]}
              onUpload={canUpload ? entries => state.upload(category, entries) : undefined}
              onOpen={state.openFile} openingFileId={state.openingFileId}
              empty={showEmpty && !linkedTransport}
              openError={state.openError?.category === category ? state.openError.message : ""}>
              {linkedTransport && <Documents trade={transactionId} refresh={state.refresh} showEmpty={showEmpty} />}
            </DocumentCard>
          );
        })}
      </div>
      {state.preview && createPortal(<Preview file={state.preview} close={state.closePreview} />, document.body)}
    </section>
  );
}
