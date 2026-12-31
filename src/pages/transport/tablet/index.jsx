import { useEffect, useRef, useState } from "react";
import Button from "../../../components/Button";
import { useTablet } from "../hooks/useTablet";
import { useTabletArrival } from "../hooks/useTabletArrival";
import { useTabletScreen } from "../hooks/useTabletScreen";
import { input, tabletName } from "../constants";
import Signing from "./Signing";
import Review from "./Review";
import DriverConsent from "./DriverConsent";

export default function Tablet() {
  useEffect(() => {
    const manifest = document.createElement("link");
    manifest.rel = "manifest";
    manifest.href = "/tablet.webmanifest";
    document.head.appendChild(manifest);
    // 가로로 끌 때 나오는 뒤로 가기 화살표와 당겨서 새로고침을 막는다.
    const roots = [document.documentElement, document.body];
    const previous = roots.map(el => el.style.overscrollBehavior);
    roots.forEach(el => { el.style.overscrollBehavior = "none"; });
    return () => {
      manifest.remove();
      roots.forEach((el, i) => { el.style.overscrollBehavior = previous[i]; });
    };
  }, []);
  const arrival = useTabletArrival();
  const m = useTablet(arrival.notify);
  const { notifications } = arrival;
  const [code, setCode] = useState("");
  const [completed, setCompleted] = useState(false);
  const job = m.status?.session;
  const pushReady = m.status?.pushRegistered && notifications.permission === "granted";
  useTabletScreen(Boolean(m.auth && (job ? !m.blocked : !pushReady)));
  const previous = useRef(null);
  // 업무가 끝나 화면이 비면 저장한 업무일 때만 2.2초 동안 저장 완료를 보여준다.
  useEffect(() => {
    if (job) {
      previous.current = job;
      const reset = setTimeout(() => setCompleted(false), 0);
      return () => clearTimeout(reset);
    }
    if (!previous.current || m.error) return;
    const saved = previous.current.id === m.savedJob;
    previous.current = null;
    const show = setTimeout(() => setCompleted(saved), 0);
    const hide = setTimeout(() => setCompleted(false), 2200);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, [job, m.error, m.savedJob]);
  if (!m.auth) return <main className="grid min-h-dvh place-items-center bg-slate-50 p-5">
    <form className="w-full max-w-md space-y-5 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
      onSubmit={e => { e.preventDefault(); m.pair(code); setCode(""); }}>
      <h1 className="text-2xl font-bold">운송 태블릿 등록</h1>
      <p>관리자 화면에서 발급한 일회용 등록번호를 입력하세요.</p>
      <input className={input} autoComplete="off" inputMode="numeric" value={code} onChange={e => setCode(e.target.value)}
        placeholder="등록번호 10자리" pattern="[0-9]{10}" required />
      {m.error && <p role="alert" className="text-red-600">{m.error}</p>}
      <Button className="w-full" disabled={m.busy} type="submit">등록하기</Button>
    </form>
  </main>;
  return <main onPointerDown={m.touch} onPointerMove={e => { if (e.buttons) m.touch(); }}
    className="flex h-dvh select-none flex-col gap-3 overflow-hidden overscroll-none bg-slate-50 p-4 text-slate-900">
    <header className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
      <span>운송확인증 / {tabletName(m.status?.tabletId)}</span>
      <div className="flex items-center gap-2">
        {notifications.supported && (notifications.permission !== "granted" ||
          (m.status?.pushPublicKey && !m.status.pushRegistered)) && (
          <Button size="sm" variant="outline"
            onClick={() => notifications.enable(m.auth, m.status?.pushPublicKey, m.refresh)}>
            {notifications.permission === "denied" ? "수신 알림 차단됨" : "수신 알림 허용"}
          </Button>
        )}
        {arrival.supported && <Button size="sm" variant="outline" onClick={arrival.toggleSound}>
          알림 소리 {arrival.soundOn ? "끄기" : "켜기"}
        </Button>}
        <span role="status" className={m.offline ? "text-amber-700" : "text-emerald-700"}>
          {m.offline ? "재연결 중" : job && arrival.arrivalId === job.id ? "새 운송확인증 도착" : m.status ? "연결됨" : "연결 중"}
        </span>
      </div>
    </header>
    {notifications.error && <p role="status" className="text-right text-xs text-slate-600">{notifications.error}</p>}
    {arrival.soundError && <p role="status" className="text-right text-xs text-slate-600">{arrival.soundError}</p>}
    {m.error && (!job?.consentPending || m.blocked) && <p role="alert" className="text-center font-semibold text-red-700">{m.error}</p>}
    <div className="min-h-0 flex-1">
      {!job ? <div className="grid h-full place-content-center gap-3 text-center">
        <h1 className="text-3xl font-bold">{completed ? "운송확인증이 저장되었습니다" : "서류 전송을 기다리고 있습니다"}</h1>
        <p className="text-lg text-slate-500">담당자의 안내에 따라 주세요.</p>
      </div> : m.blocked || (m.saving && !job.consentPending) ? <div className="grid h-full place-items-center text-xl font-bold">
        {m.saving ? "저장 중입니다. 잠시 기다려 주세요." : job.hold === "REQUESTED" ? "보류 자료 저장 중" : "잠시 기다려 주세요. 직원이 화면을 열 수 있습니다."}
      </div> : m.switchNotice ? <div className="grid h-full place-content-center gap-6 text-lg">
        서류 내용이 변경되었습니다. 다시 확인하고 작성해 주세요.<Button onClick={m.dismiss}>확인 및 계속</Button>
      </div> : job.consentPending ? <DriverConsent key={job.id} model={m} job={job} /> :
        job.phase === "SIGN" ? <Signing key={job.id + job.revision} model={m} job={job} /> :
        <Review model={m} job={job} />}
    </div>
  </main>;
}
