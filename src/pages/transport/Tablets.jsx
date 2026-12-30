import { useState } from "react";
import PageContainer from "../../components/PageContainer";
import PageHeader from "../../components/PageHeader";
import Button from "../../components/Button";
import ConfirmModal from "../../components/ConfirmModal";
import { useConfirm } from "../../hooks/useConfirm";
import { admin } from "./api/transport";
import { useAction, useTransport } from "./hooks/useTransport";
import { card, input, status, tabletName } from "./constants";

function DeviceSettings({ tablet, reload }) {
  const [minutes, setMinutes] = useState(tablet.minutes);
  const [notice, setNotice] = useState("");
  const { confirm, confirmModal } = useConfirm();
  const { busy, error, run } = useAction();
  const save = action => run(async () => {
    if (action !== "settings" && tablet.registered && !await confirm({
      title: "기기 인증 해제", message: "등록된 기기의 접속 권한을 즉시 해제합니다. 계속할까요?", danger: true,
    })) return;
    setNotice("");
    const result = await admin("tablets/" + tablet.id + "/" + action, "POST", {minutes: Number(minutes)});
    setNotice(result.code ? "등록번호 " + result.code + " · 5분간 유효" : "변경되었습니다.");
    reload();
  });
  return <section className={card + " space-y-4"}>
    <h2 className="flex items-center justify-between font-bold">{tabletName(tablet.id)} <span className="text-sm text-blue-700">{status(tablet)}</span></h2>
    <label className="block text-sm">화면 보호 (분)<input className={input} type="number" min={1} max={120} value={minutes} onChange={e => setMinutes(e.target.value)} /></label>
    <div className="flex flex-wrap gap-2">
      <Button disabled={busy} onClick={() => save("settings")}>설정 저장</Button>
      <Button variant="outline" disabled={busy || tablet.busy} onClick={() => save("issue")}>등록번호 발급</Button>
      <Button variant="dangerOutline" disabled={busy} onClick={() => save("revoke")}>인증 폐기</Button>
    </div>
    {notice && <p className="rounded-lg bg-blue-50 p-3 text-sm font-semibold text-blue-800">{notice}</p>}
    {error && <p className="text-sm text-red-600">{error}</p>}
    <ConfirmModal {...confirmModal} />
  </section>;
}

export default function Tablets() {
  const board = useTransport("transport/board", true);
  const members = useTransport("admin/transport/members");
  const owners = useTransport("enums/OWNER_COMPANY");
  const { busy, run, error } = useAction();
  const issue = board.error || members.error || owners.error || error;
  return <PageContainer width="form">
    <PageHeader title="태블릿관리" description="전용 태블릿에서 아래 주소를 열고 일회용 등록번호를 입력하세요." />
    <p className="select-all break-all rounded-lg bg-slate-100 p-3 text-sm">{window.location.origin}/tablet</p>
    {issue && <p role="alert" className="text-red-600">{issue} <Button variant="secondary" onClick={() => {board.reload();members.reload();owners.reload();}}>새로고침</Button></p>}
    {!issue && !board.data && <p>기기 상태를 불러오는 중입니다.</p>}
    <p className="text-sm text-slate-600">두 태블릿 모두 호재와 우남의 운송확인증을 받습니다. 계근의 자사가 기본으로 선택되며 전송 전에 양식을 바꿀 수 있습니다.</p>
    <div className="grid gap-4 md:grid-cols-2">{board.data?.tablets.map(t =>
      <DeviceSettings key={t.id} tablet={t} reload={board.reload} />)}</div>
    <section className={card}>
      <h2 className="font-bold">실무자별 운송 권한</h2>
      <p className="mb-4 text-sm text-slate-500">한 자사 이상 허용하면 공유 기사를 관리할 수 있습니다. 관리자는 두 자사 모두 이용합니다.</p>
      {members.data?.length === 0 && <p>실무자가 없습니다.</p>}
      {members.data?.map(m => <div key={m.id} className="flex items-center gap-5 border-t border-slate-100 py-3 text-sm">
        <span className="mr-auto">{m.name}</span>
        {owners.data?.map(o => <label key={o.value} className="flex items-center gap-2">
          <input type="checkbox" disabled={busy} checked={m.owners.includes(o.value)}
            onChange={() => run(async () => {
              const values = m.owners.includes(o.value) ? m.owners.filter(v => v !== o.value) : [...m.owners, o.value];
              await admin("members/" + m.id, "PUT", {owners: values});
              members.reload();
            })} />{o.label}
        </label>)}
      </div>)}
    </section>
  </PageContainer>;
}
