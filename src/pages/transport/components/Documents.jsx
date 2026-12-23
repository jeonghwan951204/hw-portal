import { useState } from "react";
import { createPortal } from "react-dom";
import Button from "../../../components/Button";
import ConfirmModal from "../../../components/ConfirmModal";
import { useConfirm } from "../../../hooks/useConfirm";
import { SearchField, SegmentedFilter } from "../../weighing/components/WeighingToolbar";
import { ownerCompanyLabelOf } from "../../weighing/constants";
import { office } from "../api/transport";
import { useAction, useTransport } from "../hooks/useTransport";
import { documentStatus, fmtTime } from "../constants";
import Preview from "./Preview";
import DocumentRecordsModal from "./DocumentRecordsModal";

const PAGE_SIZE = 30;
const LINKED_OPTIONS = [
  { value: "", label: "전체" },
  { value: "true", label: "연결됨" },
  { value: "false", label: "미연결" },
];

function Pager({ page, count, setPage }) {
  if (page === 1 && count < PAGE_SIZE) return null;
  return <div className="flex items-center justify-center gap-3 py-3 text-sm text-slate-600">
    <Button size="sm" variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>이전</Button>
    <span className="min-w-6 text-center font-semibold">{page}</span>
    <Button size="sm" variant="secondary" disabled={count < PAGE_SIZE} onClick={() => setPage(page + 1)}>다음</Button>
  </div>;
}

// 페이지(운송확인증 관리, 기사관리)는 검색 툴바 카드와 목록 표를 나누고,
// 거래 상세에서는 파일명 목록, 계근 상세와 전송 모달에서는 문서 요약 목록으로 보여준다.
export default function Documents({ record, trade, pending = false, onLink, refresh = 0, manage = false, showEmpty = true }) {
  const [file, setFile] = useState(null);
  const [page, setPage] = useState(1);
  const [vehicle, setVehicle] = useState("");
  const [linked, setLinked] = useState("");
  const [recordEdit, setRecordEdit] = useState(null);
  const [notice, setNotice] = useState("");
  const params = new URLSearchParams({ page, pending, vehicle, refresh });
  if (record) params.set("record", record);
  if (trade) params.set("trade", trade);
  if (manage && linked) params.set("linked", linked);
  const { data, error, reload } = useTransport("transport/documents?" + params);
  const { confirm, confirmModal } = useConfirm();
  const action = useAction();
  const searchable = !trade && !record;
  const pageLayout = manage || pending;
  const title = pending ? "기사 등록 필요" : "운송확인증";

  const changeVehicle = value => { setVehicle(value); setPage(1); setNotice(""); };
  const changeLinked = value => { setLinked(value); setPage(1); setNotice(""); };
  const resetFilters = () => { changeVehicle(""); setLinked(""); };
  const changed = message => {
    setNotice(message);
    if (page > 1 && data?.length === 1) setPage(page - 1);
    else reload();
  };
  const remove = doc => action.run(async () => {
    setNotice("");
    if (!await confirm({
      title: "운송확인증 삭제",
      message: doc.vehicle + " · " + doc.date + " 운송확인증과 계근 연결을 삭제합니다. 삭제한 문서는 복구할 수 없습니다.",
      confirmLabel: "삭제", danger: true,
    })) return;
    await office("documents/" + doc.id + "?version=" + doc.version, "DELETE");
    changed("운송확인증을 삭제했습니다.");
  });
  const open = (doc, print, filename) => action.run(async () => {
    const blob = await office("sessions/" + doc.sessionId + "/pdf?mode=" + (print ? "print" : "view"));
    setFile({
      url: URL.createObjectURL(blob),
      title: filename ?? (print ? "인쇄 미리보기 · " : "운송확인증 · ") + doc.vehicle,
      download: !print && (filename ?? `운송확인증_${doc.date}_${doc.id}.pdf`),
    });
  });

  const actions = doc => <div className="flex flex-wrap justify-end gap-1.5">
    <Button size="sm" variant="outline" disabled={action.busy} onClick={() => open(doc, false)}>PDF 보기</Button>
    <Button size="sm" variant="secondary" disabled={action.busy} onClick={() => open(doc, true)}>인쇄</Button>
    {pending && <Button size="sm" disabled={action.busy || doc.phase !== "DONE"}
      onClick={() => onLink(doc)}>기사 등록·연결</Button>}
    {manage && <>
      <Button size="sm" variant="secondary" disabled={action.busy || doc.phase !== "DONE" || !doc.recordIds.length}
        onClick={() => setRecordEdit({doc, attach: false})}>계근 분리</Button>
      <Button size="sm" variant="secondary" disabled={action.busy || doc.phase !== "DONE"}
        onClick={() => setRecordEdit({doc, attach: true})}>계근 연결</Button>
      <Button size="sm" variant="dangerOutline" disabled={action.busy || doc.phase !== "DONE"}
        onClick={() => remove(doc)}>문서 삭제</Button>
    </>}
  </div>;

  const messages = <>
    {(error || action.error) && <p role="alert" className="text-sm text-red-600">{error || action.error}</p>}
    {notice && <p role="status" className="text-sm text-blue-700">{notice}</p>}
  </>;

  const toolbar = searchable && <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="grid gap-3 sm:grid-cols-[minmax(10rem,24rem)_auto_auto] sm:items-end sm:justify-start">
      <SearchField label="차량번호" value={vehicle} placeholder="차량번호 검색" onChange={changeVehicle} />
      {manage && <SegmentedFilter label="계근 연결" value={linked} options={LINKED_OPTIONS} onChange={changeLinked} />}
      <button type="button" onClick={resetFilters} disabled={!vehicle && !linked}
        className="h-[38px] justify-self-start rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
        초기화
      </button>
    </div>
  </section>;

  const preview = file && <Preview file={file} close={() => { URL.revokeObjectURL(file.url); setFile(null); }} />;

  const modals = <>
    {preview}
    {recordEdit && <DocumentRecordsModal doc={recordEdit.doc} attach={recordEdit.attach} onClose={() => {
      setRecordEdit(null);
      reload();
    }} onSaved={count => {
      changed("계근 " + count + "건을 " + (recordEdit.attach ? "연결" : "분리") + "했습니다.");
      setRecordEdit(null);
    }} />}
    <ConfirmModal {...confirmModal} />
  </>;

  if (trade) {
    const filenameCounts = new Map();
    const files = data?.map(doc => {
      const owner = ownerCompanyLabelOf(doc.templateOwner ?? doc.owner);
      const basename = `${doc.vehicle}_${owner}`;
      const count = (filenameCounts.get(basename) ?? 0) + 1;
      filenameCounts.set(basename, count);
      const filename = count === 1 ? `${basename}.pdf` : `${basename} (${count}).pdf`;
      return { doc, filename };
    });

    return <>
      {messages}
      {showEmpty && !data && !error && <p role="status" className="text-slate-500">문서를 불러오는 중입니다.</p>}
      {showEmpty && files?.length === 0 && <p className="text-slate-500">등록된 문서 없음</p>}
      {files?.length > 0 && (
        <ul aria-busy={action.busy}>
          {files.map(({ doc, filename }) => (
            <li key={doc.id}>
              <button type="button" disabled={action.busy} onClick={() => open(doc, false, filename)}
                className="rounded py-0.5 text-left font-semibold text-blue-600 underline decoration-blue-200 underline-offset-2 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 [overflow-wrap:anywhere]">
                {filename}
              </button>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} count={data?.length ?? 0} setPage={setPage} />
      {/* 거래 상세의 스크롤 영역 밖에 PDF 미리보기를 띄운다. */}
      {preview && createPortal(preview, document.body)}
    </>;
  }

  if (pageLayout) {
    const empty = pending ? "기사 등록에 동의한 미등록 운송확인증이 없습니다." : vehicle || linked ? "검색 조건에 맞는 문서가 없습니다." : "저장한 운송확인증이 없습니다.";
    return <>
      {toolbar}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-bold text-slate-700">{title}</h2>
          <div className="flex items-center gap-2">
            {data && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
              {page > 1 ? page + "페이지 · " : ""}{data.length}건</span>}
            <Button size="sm" variant="ghost" onClick={reload}>새로고침</Button>
          </div>
        </div>
        {(error || action.error || notice) && <div className="border-b border-slate-100 px-5 py-2.5">{messages}</div>}
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm">
            <thead className="bg-slate-50 text-xs text-slate-400">
              <tr>
                {["차량번호", "운송일자", "기사", "계근 자사", "양식", "연결 계근", "상태", "저장일시"].map(label =>
                  <th key={label} className="px-4 py-2 text-left font-semibold">{label}</th>)}
                <th className="px-4 py-2 text-right font-semibold">작업</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {!data && !error && <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-400">문서를 불러오는 중입니다.</td></tr>}
              {data?.length === 0 && <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-400">{empty}</td></tr>}
              {data?.map(doc => <tr key={doc.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-2.5 font-semibold text-slate-800" title={"문서번호 " + doc.id}>{doc.vehicle}</td>
                <td className="px-4 py-2.5">{doc.date}</td>
                <td className="px-4 py-2.5">{doc.name || <span className="text-slate-400">기사 미정</span>}</td>
                <td className="px-4 py-2.5">{ownerCompanyLabelOf(doc.owner)}</td>
                <td className="px-4 py-2.5">{doc.templateOwner ? ownerCompanyLabelOf(doc.templateOwner) : "—"}</td>
                <td className="max-w-56 truncate px-4 py-2.5" title={doc.recordIds.join(", ")}>
                  {doc.recordIds.length ? doc.recordIds.join(", ") : <span className="text-slate-400">미연결</span>}</td>
                <td className={"px-4 py-2.5 " + (doc.phase === "REVIEW" || doc.result === "STAFF" ? "text-amber-600" : "")}>{documentStatus(doc)}</td>
                <td className="px-4 py-2.5 text-slate-500">{fmtTime(doc.savedAt)}</td>
                <td className="px-4 py-2">{actions(doc)}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <Pager page={page} count={data?.length ?? 0} setPage={setPage} />
      </section>
      {modals}
    </>;
  }

  return <section className="my-3 space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-sm" onClick={e => e.stopPropagation()}>
    <div className="flex items-center justify-between gap-2">
      <strong>{title}</strong>
      <Button size="sm" variant="ghost" onClick={reload}>새로고침</Button>
    </div>
    {searchable && <div className="max-w-sm">
      <SearchField label="차량번호" value={vehicle} placeholder="차량번호 검색" onChange={changeVehicle} />
    </div>}
    {messages}
    {!data && !error && <p>문서를 불러오는 중입니다.</p>}
    {data?.length === 0 && <p className="text-slate-500">해당하는 문서가 없습니다.</p>}
    {data?.map(doc => <div key={doc.id} className="flex flex-wrap items-center gap-2 border-t border-slate-100 py-2">
      <div className="mr-auto">
        <p className="font-semibold">{doc.vehicle} · {doc.name || "기사 미정"} · {ownerCompanyLabelOf(doc.owner)} 계근
          {doc.templateOwner && " · " + ownerCompanyLabelOf(doc.templateOwner) + " 양식"} · {doc.date}</p>
        <p className="text-xs text-slate-500" title={doc.id}>#{doc.id.slice(0, 8)} · 저장 {fmtTime(doc.savedAt)}
          {doc.recordIds.length ? " · 계근 " + doc.recordIds.join(", ") : " · 계근 미연결"}
          {doc.result === "STAFF" && " · 직원 종료 (기사 미확인)"}</p>
      </div>
      {actions(doc)}
    </div>)}
    <Pager page={page} count={data?.length ?? 0} setPage={setPage} />
    {modals}
  </section>;
}
