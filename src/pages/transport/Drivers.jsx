import { useState } from "react";
import PageContainer from "../../components/PageContainer";
import PageHeader from "../../components/PageHeader";
import Button from "../../components/Button";
import Modal from "../../components/Modal";
import ConfirmModal from "../../components/ConfirmModal";
import Tabs from "../../components/Tabs";
import { useConfirm } from "../../hooks/useConfirm";
import Documents from "./components/Documents";
import { SearchField } from "../weighing/components/WeighingToolbar";
import { office } from "./api/transport";
import { useAction, useTransport } from "./hooks/useTransport";
import { input, normalize } from "./constants";

function DriverForm({ initial, doc, drivers, close, saved }) {
  const [driver, setDriver] = useState(initial);
  const [vehicles, setVehicles] = useState(initial.vehicles.join(", "));
  const [assign, setAssign] = useState(false);
  const { busy, error, run } = useAction();
  const { confirm, confirmModal } = useConfirm();
  const linking = doc && !doc.driverId;
  const submit = () => run(async () => {
    const numbers = vehicles.split(/[,\n]/).map(normalize).filter(Boolean);
    if (linking && assign) numbers.push(normalize(doc.vehicle));
    const replace = drivers.some(d => d.id !== driver.id && d.vehicles.some(v => numbers.includes(v)));
    if (replace && !await confirm({title: "기본 기사 변경", message: "이미 다른 기사에게 등록된 차량이 있습니다. 기본 기사를 변경할까요?", confirmLabel: "변경"})) return;
    if (linking && !await confirm({title: "기사 연결 확인", message: doc.vehicle + " 운송확인증을 " + driver.name + " 기사에게 연결합니다.", confirmLabel: "연결"})) return;
    const body = { name: driver.name, phone: driver.phone, carrierName: driver.carrierName ?? "", vehicles: numbers, replace };
    const id = driver.id;
    if (linking) {
      const existing = drivers.find(d => d.id === id);
      const update = !existing?.phone || assign || body.carrierName !== (existing.carrierName ?? "");
      await office("sessions/" + doc.sessionId + "/link", "POST", {
        version: doc.version, driverId: id, driver: update ? body : undefined,
      });
    } else {
      await office(id ? "drivers/" + id : "drivers", id ? "PUT" : "POST", body);
    }
    saved();
  });
  return <Modal title={doc ? doc.vehicle + " · 기사 등록 및 연결" : driver.id ? "기사 수정" : "기사 등록"}
    onSubmit={submit} closeDisabled={busy} onClose={close} footer={<>
      <Button disabled={busy} variant="secondary" onClick={close}>닫기</Button>
      <Button type="submit" disabled={busy}>{linking ? "저장 및 연결" : "저장"}</Button>
    </>}>
    {linking && <label className="block text-sm">기존 기사 찾기
      <select className={input} value={driver.id || ""} onChange={e => {
        const next = drivers.find(d => d.id === e.target.value) || initial;
        setDriver(next); setVehicles(next.vehicles.join(", "));
      }}>
        <option value="">신규 기사 등록</option>
        {drivers.map(d => <option key={d.id} value={d.id}>{d.name} · {d.phone || "전화번호 미등록"} · {d.vehicles.join(", ")}</option>)}
      </select>
    </label>}
    <label className="block text-sm">성명<input required maxLength={80} readOnly={Boolean(linking && driver.id)} className={input}
      value={driver.name} onChange={e => setDriver({...driver, name: e.target.value})} /></label>
    <label className="block text-sm">전화번호<input type="tel" required={!!doc} maxLength={30} className={input}
      readOnly={Boolean(linking && drivers.find(d => d.id === driver.id)?.phone)}
      value={driver.phone || ""} onChange={e => setDriver({...driver, phone: e.target.value})} /></label>
    <label className="block text-sm">운송업체<input type="text" maxLength={80} className={input}
      value={driver.carrierName ?? ""} onChange={e => setDriver({...driver, carrierName: e.target.value})} /></label>
    {linking ? <label className="flex gap-2 text-sm"><input type="checkbox" checked={assign} onChange={e => setAssign(e.target.checked)} />
      {doc.vehicle}의 기본 기사로 지정</label> :
      <label className="block text-sm">기본 차량번호<input className={input} placeholder="여러 대는 쉼표로 구분" value={vehicles} onChange={e => setVehicles(e.target.value)} /></label>}
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <ConfirmModal {...confirmModal} />
  </Modal>;
}

const blank = { name: "", carrierName: "", vehicles: [] };
const TABS = [
  { key: "drivers", label: "등록 기사" },
  { key: "pending", label: "기사 등록 필요" },
];

function DriverList({ drivers, query, setQuery, onEdit, onDelete, busy, error }) {
  const filtered = drivers.filter(d => normalize([d.name, d.phone, d.carrierName, ...d.vehicles].join(" ")).includes(normalize(query)));
  return <>
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-[minmax(10rem,24rem)_auto] sm:items-end sm:justify-start">
        <SearchField label="기사 검색" value={query} placeholder="성명, 전화번호, 운송업체, 차량번호 검색" onChange={setQuery} />
        <button type="button" onClick={() => setQuery("")} disabled={!query}
          className="h-[38px] justify-self-start rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
          초기화
        </button>
      </div>
    </section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-bold text-slate-700">기사 목록</h2>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
          {filtered.length === drivers.length ? drivers.length + "명" : filtered.length + " / " + drivers.length + "명"}
        </span>
      </div>
      <p className="border-b border-slate-100 px-5 py-2.5 text-xs text-slate-500">
        기사 정보는 최초 등록일부터 3년이 지나면 자동으로 삭제됩니다. 기사가 동의 철회를 요청하면 확인 후 삭제해 주세요.</p>
      {error && <p role="alert" className="border-b border-red-100 bg-red-50 px-5 py-2.5 text-xs font-semibold text-red-600">{error}</p>}
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-slate-50 text-xs text-slate-400">
            <tr>
              <th className="px-4 py-2 text-left font-semibold">성명</th>
              <th className="px-4 py-2 text-left font-semibold">전화번호</th>
              <th className="px-4 py-2 text-left font-semibold">운송업체</th>
              <th className="w-full px-4 py-2 text-left font-semibold">기본 차량번호</th>
              <th className="px-4 py-2 text-left font-semibold">최초 등록일</th>
              <th className="px-4 py-2 text-left font-semibold">삭제 예정일</th>
              <th className="px-4 py-2 text-right font-semibold">작업</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {!filtered.length && <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-400">
              {drivers.length ? "검색 조건에 맞는 기사가 없습니다." : "등록된 기사가 없습니다."}</td></tr>}
            {filtered.map(d => <tr key={d.id} className="hover:bg-slate-50/60">
              <td className="px-4 py-2.5 font-semibold text-slate-800">{d.name}</td>
              <td className="px-4 py-2.5">{d.phone || <span className="text-slate-400">전화번호 미등록</span>}</td>
              <td className="px-4 py-2.5">{d.carrierName || <span className="text-slate-400">—</span>}</td>
              <td className="whitespace-normal px-4 py-2.5">{d.vehicles.join(", ") || <span className="text-slate-400">기본 차량 없음</span>}</td>
              <td className="px-4 py-2.5">{d.createdAt?.slice(0, 10) || "—"}</td>
              <td className="px-4 py-2.5 text-slate-500">{d.deleteOn || "—"}</td>
              <td className="px-4 py-2">
                <div className="flex justify-end gap-1.5">
                  <Button size="sm" variant="secondary" disabled={busy} onClick={() => onEdit(d)}>수정</Button>
                  <Button size="sm" variant="dangerOutline" disabled={busy} onClick={() => onDelete(d)}>삭제</Button>
                </div>
              </td>
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>
  </>;
}

export default function Drivers() {
  const { data, error, reload } = useTransport("transport/drivers");
  const [tab, setTab] = useState("drivers");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const action = useAction();
  const { confirm, confirmModal } = useConfirm();
  const remove = driver => action.run(async () => {
    if (!await confirm({
      title: "기사 정보 삭제",
      message: driver.name + " 기사의 성명, 전화번호, 운송업체와 기본 차량을 삭제합니다. 저장한 운송확인증은 남고 기사 연결만 끊깁니다. 삭제한 정보는 복구할 수 없습니다.",
      confirmLabel: "삭제", danger: true,
    })) return;
    await office("drivers/" + driver.id, "DELETE");
    reload();
    setRefresh(n => n + 1);
  });
  return <PageContainer>
    <PageHeader title="기사관리" description="호재와 우남이 함께 사용하는 기사와 기본 차량을 관리합니다."
      actions={<Button disabled={!data} onClick={() => setEditing({initial: blank})}>기사 등록</Button>} />
    <Tabs tabs={TABS} active={tab} onChange={setTab} />
    {error && <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-10 text-center shadow-sm">
      <p className="text-sm text-red-600">{error}</p>
      <Button className="mt-4" variant="dangerOutline" size="sm" onClick={reload}>다시 시도</Button>
    </div>}
    {!data && !error && <div className="rounded-2xl border border-slate-200 bg-white px-5 py-14 text-center text-sm text-slate-400 shadow-sm">
      기사를 불러오는 중입니다.</div>}
    {data && <>
      {tab === "drivers"
        ? <DriverList drivers={data} query={query} setQuery={setQuery} onEdit={d => setEditing({initial: d})}
          onDelete={remove} busy={action.busy} error={action.error} />
        : <Documents pending refresh={refresh} onLink={doc => setEditing({doc, initial: data.find(d => d.id === doc.driverId) || blank})} />}
      {editing && <DriverForm {...editing} drivers={data} close={() => setEditing(null)}
        saved={() => { setEditing(null); reload(); setRefresh(n => n + 1); }} />}
    </>}
    <ConfirmModal {...confirmModal} />
  </PageContainer>;
}
