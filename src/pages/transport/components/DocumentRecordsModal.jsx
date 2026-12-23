import Button from "../../../components/Button";
import Modal from "../../../components/Modal";
import { formatWeight, ownerCompanyLabelOf } from "../../weighing/constants";
import { input } from "../constants";
import { useDocumentRecords } from "../hooks/useDocumentRecords";

export default function DocumentRecordsModal({ doc, attach, onClose, onSaved }) {
  const m = useDocumentRecords(doc, attach, onSaved);
  const { data, error, reload } = m.records;
  const title = attach ? "계근 연결" : "계근 분리";
  return <Modal title={title} size="lg" onClose={onClose} closeDisabled={m.action.busy}
    description={ownerCompanyLabelOf(doc.templateOwner || doc.owner) + " 양식 · " + doc.vehicle + " · 운송일자 " + doc.date}
    footer={<>
      <Button variant="secondary" disabled={m.action.busy} onClick={onClose}>닫기</Button>
      <Button disabled={!m.selected.length || m.action.busy} onClick={m.save}>
        {m.selected.length}건 {attach ? "연결" : "분리"}
      </Button>
    </>}>
    <p className="text-sm text-slate-600">{attach
      ? ownerCompanyLabelOf(doc.templateOwner || doc.owner) + " 계근 중 차량번호가 같은 계근을 선택해 추가합니다. 문서 양식의 자사 기준입니다."
      : "분리할 계근을 선택하세요. 모두 분리해도 서명한 PDF는 미연결 목록에서 볼 수 있습니다."}</p>
    {attach && <div className="flex flex-wrap items-end gap-2 text-sm">
      <label>계량일자<input className={input} type="date" value={m.date} disabled={m.action.busy}
        onChange={e => m.changeDate(e.target.value)} /></label>
      <Button variant="secondary" disabled={!m.date || m.action.busy} onClick={() => m.changeDate("")}>모든 날짜</Button>
    </div>}
    {error && <p role="alert" className="text-sm text-red-600">{error}{" "}
      <Button size="sm" variant="secondary" onClick={reload}>다시 조회</Button></p>}
    {!data && !error && <p className="text-sm">계근을 불러오는 중입니다.</p>}
    {data?.length === 0 && <p className="text-sm text-slate-500">{attach ? "연결할 수 있는 계근이 없습니다." : "현재 연결된 계근이 없습니다."}</p>}
    {data?.length > 0 && <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
      <table className="w-full whitespace-nowrap text-left text-sm">
        <thead className="sticky top-0 bg-slate-100"><tr>
          {["선택", "계근", "계량일시", "거래처", "품목", "실중량"].map(label => <th className="p-2" key={label}>{label}</th>)}
        </tr></thead>
        <tbody>{data.map(row => <tr key={row.id} className="border-t border-slate-100">
          <td className="p-2"><input type="checkbox" aria-label={"계근 " + row.id} checked={m.selected.includes(row.id)}
            disabled={m.action.busy} onChange={() => m.toggle(row.id)} /></td>
          <td className="p-2">#{row.id} {row.removed && <span className="text-xs text-slate-500">원본 삭제됨</span>}</td>
          <td className="p-2">{row.date} {row.time?.slice(0, 5)}</td>
          <td className="p-2">{row.counterparty || "—"}</td>
          <td className="p-2">{row.item || "—"}</td>
          <td className="p-2">{formatWeight(row.net)}</td>
        </tr>)}</tbody>
      </table>
    </div>}
    {(m.page > 1 || data?.length === 30) && <div className="flex justify-center gap-3 text-sm">
      <Button size="sm" disabled={m.page === 1 || m.action.busy} onClick={() => m.setPage(m.page - 1)}>이전</Button>
      <span className="self-center">{m.page}</span>
      <Button size="sm" disabled={data?.length !== 30 || m.action.busy} onClick={() => m.setPage(m.page + 1)}>다음</Button>
    </div>}
    {m.action.error && <p className="text-sm text-red-600" role="alert">{m.action.error}</p>}
  </Modal>;
}
