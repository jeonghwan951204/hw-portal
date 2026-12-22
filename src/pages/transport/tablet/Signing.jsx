import { useEffect, useRef, useState } from "react";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import Button from "../../../components/Button";
import ConfirmModal from "../../../components/ConfirmModal";
import { useConfirm } from "../../../hooks/useConfirm";
import { device } from "../api/transport";
import { company } from "../constants";

GlobalWorkerOptions.workerSrc = workerUrl;
const allowTestInput = import.meta.env.MODE === "staging";
const point = (e, canvas) => {
  const rect = canvas.getBoundingClientRect();
  const clamp = n => Math.max(0, Math.min(1, n));
  return [clamp((e.clientX - rect.left) / rect.width), clamp((e.clientY - rect.top) / rect.height)];
};
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function draw(canvas, strokes) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = ctx.lineJoin = "round";
  for (const line of strokes) {
    ctx.lineWidth = line.width * canvas.width / 595.32;
    ctx.beginPath();
    const [x, y] = line.points[0];
    ctx.moveTo(x * canvas.width, y * canvas.height);
    ctx.lineTo(x * canvas.width + 0.01, y * canvas.height);
    for (const [px, py] of line.points) ctx.lineTo(px * canvas.width, py * canvas.height);
    ctx.stroke();
  }
}

export default function Signing({ model: m, job }) {
  const paper = useRef(null), layer = useRef(null), panel = useRef(null);
  const writingPointer = useRef(null), undo = useRef([]);
  const [mode, setMode] = useState("pen");
  const [width, setWidth] = useState(1.25);
  const [unsaved, setUnsaved] = useState(false);
  const changed = useRef(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [details, setDetails] = useState(null);
  const [hasInk, setHasInk] = useState(false);
  const { confirm, confirmModal } = useConfirm();
  const path = job.id + "/" + job.version;
  const { auth, ink } = m;
  // 양식 한 장이 화면 안에 모두 들어오게 맞춘다. 이동·확대는 하지 않는다.
  const fit = () => {
    const box = panel.current, canvas = layer.current;
    if (!box || !canvas) return;
    const w = Math.min(box.clientWidth, box.clientHeight * canvas.width / canvas.height);
    canvas.parentElement.style.width = w + "px";
  };
  useEffect(() => {
    let task, stopped = false;
    const controller = new AbortController();
    async function load() {
      setError("");
      const [pdf, draft] = await Promise.all(["pdf", "draft"].map(endpoint =>
        device(auth, path + "/" + endpoint, "GET", null, controller.signal)));
      const data = await pdf.arrayBuffer();
      if (stopped) return;
      task = getDocument({data, isEvalSupported: false, useSystemFonts: false});
      const doc = await task.promise;
      const page = await doc.getPage(1);
      if (stopped) return;
      const viewport = page.getViewport({scale: 3});
      for (const canvas of [paper.current, layer.current]) {
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
      }
      await page.render({ canvas: paper.current, viewport }).promise;
      if (stopped) return;
      ink.current ??= draft.strokes;
      draw(layer.current, ink.current);
      setDetails({
        needsName: draft.needsName, needsPhone: draft.needsPhone,
        signatureGuide: draft.signatureGuide,
        sheetNumber: draft.sheetNumber ?? 1, sheetCount: draft.sheetCount ?? 1, templateOwner: draft.templateOwner,
      });
      setHasInk(Boolean(ink.current.length));
      setReady(true);
      fit();
    }
    load().catch(() => { if (!stopped) setError("양식을 열지 못했습니다."); });
    window.addEventListener("resize", fit);
    return () => {
      stopped = true;
      controller.abort();
      task?.destroy();
      window.removeEventListener("resize", fit);
    };
  }, [auth, path, ink, retry, job.needsName]);

  // 화면이 꺼졌다 켜지면 안드로이드 Chrome이 canvas 그림을 비울 수 있다.
  // 다시 보이거나 canvas가 복구되면 양식을 다시 불러와 그리고, 작성 중인 필기는 그대로 다시 그린다.
  useEffect(() => {
    const redraw = () => { if (!document.hidden) setRetry(n => n + 1); };
    const canvases = [paper.current, layer.current];
    document.addEventListener("visibilitychange", redraw);
    canvases.forEach(canvas => canvas?.addEventListener("contextrestored", redraw));
    return () => {
      document.removeEventListener("visibilitychange", redraw);
      canvases.forEach(canvas => canvas?.removeEventListener("contextrestored", redraw));
    };
  }, []);

  // 한 번에 한 요청만 보내 늦게 끝난 이전 저장이 최신 필기를 덮지 않게 한다.
  useEffect(() => {
    let stopped = false, pending = false, saved = changed.current;
    const controller = new AbortController();
    const save = async () => {
      if (stopped || pending || writingPointer.current != null || !ink.current || saved === changed.current) return;
      const revision = changed.current;
      pending = true;
      try {
        await device(auth, path + "/draft", "POST", { strokes: ink.current }, controller.signal);
        saved = revision;
        if (!stopped) setUnsaved(false);
      } catch {
        if (!stopped) setUnsaved(true);
      } finally { pending = false; }
    };
    const timer = setInterval(save, 1800);
    return () => { stopped = true; controller.abort(); clearInterval(timer); };
  }, [auth, path, ink]);
  const repaint = () => {
    changed.current++;
    draw(layer.current, ink.current);
    setHasInk(ink.current.length > 0);
  };
  const remember = () => { undo.current = [...undo.current.slice(-29), ink.current.slice()]; };
  const write = e => {
    const p = point(e, layer.current);
    if (mode === "erase") {
      ink.current = ink.current.filter(line => !line.points.some(q => distance(p, q) < 0.014));
    } else {
      // 긴 서명도 전체 캔버스를 매번 다시 그리지 않고 마지막 선분만 그린다.
      const line = ink.current.at(-1);
      const previous = line.points.at(-1);
      line.points.push(p);
      const canvas = layer.current;
      const ctx = canvas.getContext("2d");
      ctx.lineWidth = line.width * canvas.width / 595.32;
      ctx.beginPath();
      ctx.moveTo((previous || p)[0] * canvas.width, (previous || p)[1] * canvas.height);
      ctx.lineTo(p[0] * canvas.width + (previous ? 0 : 0.01), p[1] * canvas.height);
      ctx.stroke();
      changed.current++;
      if (!previous) setHasInk(true);
      return;
    }
    repaint();
  };
  const down = e => {
    if (!ready || m.busy || writingPointer.current != null || !ink.current || e.button !== 0) return;
    const testPointer = allowTestInput && (e.pointerType === "mouse" || e.pointerType === "touch");
    // 운영에서는 펜만 쓰고 손가락 터치는 무시한다.
    if (!(e.pointerType === "pen" || testPointer) || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    writingPointer.current = e.pointerId;
    remember();
    if (mode === "pen") ink.current.push({width, points: []});
    write(e);
  };
  const move = e => {
    if (writingPointer.current === e.pointerId && ink.current) write(e);
  };
  const up = e => {
    if (writingPointer.current === e.pointerId) writingPointer.current = null;
  };
  const needsName = details?.needsName ?? job.needsName;
  const needsPhone = details?.needsPhone;
  const signatureGuide = details?.signatureGuide;
  const hasNext = details && details.sheetNumber < details.sheetCount;
  const instruction = needsPhone
    ? (needsName ? "성명, 휴대폰 번호와 서명" : "휴대폰 번호와 서명")
    : (needsName ? "성명과 서명" : "서명");
  return <div className="flex h-full min-h-0 touch-none flex-col gap-2 overscroll-none">
    {details?.sheetCount === 2 && <p className="text-sm font-semibold">
      {details.sheetNumber} / {details.sheetCount}장 · {company[details.templateOwner]} 운송확인증
    </p>}
    <div className="flex flex-wrap items-center justify-center gap-2">
      <strong className="mr-auto text-sm">{instruction}을 {allowTestInput ? "펜, 마우스 또는 터치로" : "펜으로"} 작성해 주세요.</strong>
      <Button variant={mode === "pen" ? "primary" : "secondary"} onClick={() => setMode("pen")}>
        {allowTestInput ? "쓰기" : "펜"}
      </Button>
      <select aria-label="펜 굵기" className="rounded-lg border p-2 text-sm" value={width} onChange={e => setWidth(+e.target.value)}>
        <option value="0.8">가는 선</option><option value="1.25">보통</option><option value="2">굵은 선</option>
      </select>
      <Button variant={mode === "erase" ? "primary" : "secondary"} onClick={() => setMode("erase")}>지우개</Button>
      <Button variant="secondary" onClick={() => { if (undo.current.length) { ink.current = undo.current.pop(); repaint(); } }}>실행 취소</Button>
      <Button variant="secondary" disabled={!hasInk} onClick={async () => {
        if (await confirm({ title:"전체 필기 삭제", message:"직접 쓴 내용을 모두 지울까요?", danger:true })) { remember(); ink.current = []; repaint(); }
      }}>모두 지우기</Button>
    </div>
    {unsaved && <p role="status" className="text-amber-800">임시 저장을 재시도합니다. 화면을 닫지 마세요.</p>}
    {error && <p>{error} <Button onClick={() => setRetry(n => n + 1)}>다시 열기</Button></p>}
    <div ref={panel} className="grid min-h-0 flex-1 touch-none place-items-center overflow-hidden overscroll-none rounded-xl border border-slate-300 bg-white">
      <div className="relative">
        <canvas ref={paper} className="block w-full" />
        {signatureGuide && <span aria-hidden="true"
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-sm text-slate-300"
          style={{ left: signatureGuide.x * 100 + "%", top: signatureGuide.y * 100 + "%" }}>서명</span>}
        <canvas ref={layer} className="absolute inset-0 w-full touch-none" onPointerDown={down} onPointerMove={move}
          onPointerUp={up} onLostPointerCapture={up} onPointerCancel={up} />
      </div>
    </div>
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm text-slate-500">{!ready && "양식 준비 중…"}</span>
      <Button className="!h-12 !px-7 !text-base" disabled={!ready || !hasInk || m.busy} onClick={async () => {
        if (await confirm({title:"작성 내용 확인", message: instruction + "을 모두 작성하셨나요?", confirmLabel:"제출"})) m.submit(job);
      }}>{hasNext ? "저장하고 다음 양식 작성" : "작성 완료 및 제출"}</Button>
    </div>
    <ConfirmModal {...confirmModal} />
  </div>;
}
