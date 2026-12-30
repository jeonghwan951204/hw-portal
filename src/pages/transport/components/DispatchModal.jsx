import { useState } from "react";
import Button from "../../../components/Button";
import ConfirmModal from "../../../components/ConfirmModal";
import Modal from "../../../components/Modal";
import { formatWeight, ownerCompanyLabelOf as owner } from "../../weighing/constants";
import { useDispatch } from "../hooks/useDispatch";
import { company, fmtTime, input, phaseLabel, status, tabletName } from "../constants";
import Documents from "./Documents";
import DriverSelect from "./DriverSelect";

function Workflow({ model: m }) {
  const { tablets, sessions } = m.board.data;
  const held = sessions.filter(s => s.hold === "HELD");
  return <>
    <div className="grid gap-3 sm:grid-cols-2">
      {tablets.map(t => {
        const job = sessions.find(s => s.tabletId === t.id);
        const canSend = m.edit ? m.edit.id === job?.id && job.hold === "ACTIVE" && t.online : t.ready;
        const sending = m.edit?.id && job?.id === m.edit.id;
        return <div key={t.id} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between">
            <strong>{tabletName(t.id)}</strong>
            <span className={t.ready ? "font-semibold text-emerald-700" : "text-slate-500"}>{status(t)}</span>
          </div>
          {job && <p>{owner(job.owner)} 계근 · {job.vehicle} · {phaseLabel(job)} {job.protected && "· 화면 보호"} {job.hold === "REQUESTED" && "· 보류 저장 대기"}
            <span className="block text-xs text-slate-500">최근 조작 {fmtTime(t.lastInput)}</span></p>}
          <div className="flex flex-wrap gap-1.5">
            {(!t.busy || sending) && <Button disabled={!m.first || !canSend || !m.drivers.data} onClick={() => m.send(t)}>
              {sending ? "수정·재전송" : tabletName(t.id) + "로 전송"}</Button>}
            {job && <>
              {job.hold === "ACTIVE" && <>
                {!sending && job.phase !== "REVIEW" && <Button size="sm" variant="outline" onClick={() => m.revise(job)}>수정</Button>}
                {job.protected && <Button size="sm" onClick={() => m.apply(job, "unlock")}>화면 열기</Button>}
                <Button size="sm" variant="secondary" onClick={() => m.apply(job, "hold")}>보류</Button>
              </>}
              <Button size="sm" variant={job.phase === "REVIEW" ? "secondary" : "dangerOutline"} onClick={() => m.apply(job, job.phase === "REVIEW" ? "finish" : "cancel")}>
                {job.phase === "REVIEW" ? "확인 종료" : "취소"}</Button>
            </>}
          </div>
        </div>;
      })}
    </div>
    {held.length > 0 && <section className="space-y-2 rounded-xl bg-amber-50 p-3">
      <strong>보류 업무 {held.length}건</strong>
      {held.map(s => <div key={s.id} className="flex flex-wrap items-center gap-2">
        <p className="mr-auto">{s.vehicle} · {owner(s.owner)} 계근 · {phaseLabel(s)} · {fmtTime(s.updatedAt)}</p>
        {tablets.map(t => <Button key={t.id} disabled={!t.ready} size="sm" variant="outline"
          onClick={() => m.apply(s, "resume", t.id)}>{tabletName(t.id)} 재개</Button>)}
        <Button variant="dangerOutline" size="sm" onClick={() => m.apply(s, "delete")}>보류 삭제</Button>
      </div>)}
    </section>}
  </>;
}

function TemplateOwner({ model: m }) {
  const { linkedPlace, form, board, first } = m;
  const label = linkedPlace === "origin" ? "상차지 · 양식 자사" : linkedPlace === "destination" ? "하차지 · 양식 자사" : "양식 자사";
  return <label>{label}
    <select className={input} value={form.templateOwner} disabled={!m.canChangeRows}
      onChange={e => m.patch({templateOwner: e.target.value, additionalTemplateOwner: null})}>
      {!board.data.owners.includes(form.templateOwner) && <option value={form.templateOwner} disabled>권한이 있는 자사를 선택하세요</option>}
      {board.data.owners.map(code => <option key={code} value={code}>
        {company[code]}{code === first?.owner ? " (계근 자사)" : ""}
      </option>)}
    </select>
  </label>;
}

function Selection({ model: m }) {
  const { first, form, rows, result } = m;
  const additionalOwner = form.additionalTemplateOwner ?? m.board.data.owners.find(code => code !== form.templateOwner);
  return <>
    <div className="flex flex-wrap items-center gap-2">
      <strong>계근 선택</strong>
      <input type="date" aria-label="계량일자" className={input + " max-w-44"} value={m.date} onChange={e => m.changeDate(e.target.value)} />
      <input className={input + " max-w-40"} placeholder="차량번호 검색" value={m.vehicle} onChange={e => m.changeVehicle(e.target.value)} />
      <Button variant="secondary" onClick={m.clear}>{m.edit ? "수정 취소" : "선택 초기화"}</Button>
    </div>
    {m.edit && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
      {tabletName(m.edit.tabletId)} · {m.edit.vehicle} 수정 중입니다. 원본에서 바뀐 계근은 재전송할 때 반영됩니다.
      {m.edit.previousPlace && <span className="block">기존 {m.linkedPlace === "origin" ? "상차지" : "하차지"} ‘{m.edit.previousPlace}’은 재전송 시 선택한 양식의 상호로 바뀝니다.</span>}
      {!m.canChangeRows && <span className="block">첫 장을 저장했습니다. 두 번째 양식의 작성 내용을 수정할 수 있습니다.</span>}
    </p>}
    <div className="max-h-52 overflow-auto rounded-lg border border-slate-200">
      {result.error ? <p className="p-3 text-red-600">{result.error}</p> : !result.rows ? <p className="p-3">계근 조회 중…</p> :
        !result.rows.length ? <p className="p-3">해당하는 계근이 없습니다.</p> :
        <table className="w-full whitespace-nowrap text-left text-xs">
          <thead className="sticky top-0 bg-slate-100 text-slate-600"><tr>{["선택", "자사", "시간", "차량", "구분", "거래처", "품목", "실중량"].map(t => <th className="p-2" key={t}>{t}</th>)}</tr></thead>
          <tbody>{result.rows.map(row => {
            const selected = rows.some(r => r.id === row.id);
            const disabled = !m.canChangeRows || !m.allowed(row) || !m.drivers.data;
            return <tr key={row.id} className={disabled ? "text-slate-400" : selected ? "bg-blue-50" : "hover:bg-slate-50"}>
              <td className="p-2"><input type="checkbox" checked={selected} disabled={disabled} aria-label={"계근 " + row.id} onChange={() => m.toggle(row)} /></td>
              {[owner(row.owner), (row.secondAt || row.firstAt || "").slice(0, 5), row.vehicle, row.direction,
                row.counterparty, row.item, formatWeight(row.net)].map((value, i) => <td className="p-2" key={i}>{value}</td>)}
            </tr>;
          })}</tbody>
        </table>}
    </div>
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="mr-auto font-semibold">{first ? company[form.templateOwner] + " 양식 · " + first.vehicle + " · 같은 자사·차량·방향만 선택 가능" : "첫 계근을 선택하면 차량과 기사를 불러옵니다."}
        {" · "}{rows.length}건 / {formatWeight(rows.reduce((sum, r) => sum + Number(r.net), 0))}</span>
      <Button size="sm" variant="secondary" disabled={m.page === 1} onClick={() => m.changePage(m.page - 1)}>이전</Button>{m.page}
      <Button size="sm" variant="secondary" disabled={!result.pages || m.page >= result.pages} onClick={() => m.changePage(m.page + 1)}>다음</Button>
    </div>
    {!!rows.length && <div className="flex flex-wrap gap-1">{rows.map(r => <button key={r.id} disabled={!m.canChangeRows} onClick={() => m.toggle(r)}
      className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700">#{r.id} {r.item} {formatWeight(r.net)} {m.canChangeRows && "×"}</button>)}</div>}
    {first && !m.linkedPlace && <p className="text-xs text-amber-800">입출고 구분이 없어 상·하차지와 양식 자사를 각각 지정해 주세요.</p>}
    <div className="grid gap-3 sm:grid-cols-3">
      <DriverSelect drivers={m.drivers.data} vehicle={first?.vehicle} value={form.driverId}
        onSelect={m.selectDriver} />
      <label>운송·서명일자<input className={input + " bg-slate-50"} value={m.transportDate}
        placeholder="계근 선택 시 지정" readOnly /></label>
      {m.linkedPlace === "origin" ? <TemplateOwner model={m} /> :
        <label>상차지<input className={input} value={form.origin} onChange={e => m.patch({origin:e.target.value})} /></label>}
      {m.linkedPlace === "destination" ? <TemplateOwner model={m} /> :
        <label>하차지<input className={input} value={form.destination} onChange={e => m.patch({destination:e.target.value})} /></label>}
      {first && !m.linkedPlace && <TemplateOwner model={m} />}
      <div className="space-y-2 self-center">
        <label className="block"><input type="checkbox" checked={form.review} onChange={e => m.patch({review:e.target.checked})} /> 저장 후 계근 확인</label>
      </div>
    </div>
    {first && m.canChangeRows && additionalOwner && <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
      <input type="checkbox" checked={!!form.additionalTemplateOwner}
        onChange={e => m.patch({additionalTemplateOwner: e.target.checked ? additionalOwner : null})} />
      {company[additionalOwner]} 운송확인증도 작성{form.additionalTemplateOwner && " · 총 2장"}
    </label>}
  </>;
}

export default function DispatchModal({ onClose }) {
  const model = useDispatch();
  const [history, setHistory] = useState(false);
  const { board, drivers, action } = model;
  const error = board.error || drivers.error || action.error;
  return <Modal title="태블릿 전송" size="xl" onClose={onClose} closeDisabled={action.busy}>
    <div className="flex gap-2">
      <Button variant={history ? "secondary" : "primary"} onClick={() => setHistory(false)}>전송 및 진행 현황</Button>
      <Button variant={history ? "primary" : "secondary"} onClick={() => setHistory(true)}>운송확인증 조회</Button>
    </div>
    {history ? <Documents /> : <fieldset disabled={action.busy} className="min-w-0 space-y-3 text-sm text-slate-700">
      {board.data?.owners.length ? <><Selection model={model} /><Workflow model={model} /></> :
        board.data ? <p>관리자에게 태블릿관리에서 자사 권한을 요청해 주세요.</p> : !error && <p>기기 상태를 확인하고 있습니다.</p>}
      {(error || model.notice) && <p role="status" className={error ? "text-red-600" : "text-blue-700"}>{error || model.notice}</p>}
    </fieldset>}
    <ConfirmModal {...model.confirmModal} />
  </Modal>;
}
