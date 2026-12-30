import { useEffect, useRef, useState } from "react";
import { device, subscribe } from "../api/transport";
import { useAction } from "./useTransport";

const storageKey = "transport.tablet";
const uuid = () => crypto.randomUUID?.() || "10000000-1000-4000-8000-100000000000".replace(/[018]/g,
  n => (Number(n) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(n) / 4)))).toString(16));
const client = uuid();
const stamp = session => session.id + "/" + session.version;

export function useTablet(onArrival) {
  const [token, setToken] = useState(() => localStorage.getItem(storageKey));
  const [status, setStatus] = useState(null);
  const [offline, setOffline] = useState(false);
  const [warning, setWarning] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [switchNotice, setSwitchNotice] = useState(false);
  const [savedJob, setSavedJob] = useState(null);
  const [saving, setSaving] = useState(false);
  const current = useRef(null);
  const ink = useRef(null);
  const lastInput = useRef(Date.now());
  const poll = useRef(null);
  const submitting = useRef(false);
  const submission = useRef(null);
  const auth = token && "Tablet " + token + ":" + client;
  const action = useAction();
  const { setError } = action;
  const touch = () => { lastInput.current = Date.now(); };

  useEffect(() => {
    if (!auth) return;
    let stopped = false, connected = false, polling = false, again = false, stopSocket, reported = 0;
    let timer, minutes = 5;
    const controller = new AbortController();
    const signal = controller.signal;
    async function refresh() {
      if (stopped) return;
      if (polling || submitting.current) { again = true; return; }
      clearTimeout(timer);
      polling = true;
      try {
        const now = lastInput.current;
        const wasConnected = connected;
        const params = new URLSearchParams({connect: !wasConnected, empty: !current.current, touched: now > reported});
        const response = await device(auth, "heartbeat?" + params, "POST", null, signal);
        if (stopped) return;
        if (submitting.current) { again = true; return; }
        if (!connected) {
          connected = true;
          stopSocket = subscribe(auth, refresh);
        }
        minutes = response.minutes;
        reported = now;
        const next = response.session || null;
        const previous = current.current;
        if (wasConnected && !previous && next?.phase === "SIGN" && next.hold === "ACTIVE" && !next.protected) {
          onArrival(next.id, response.pushRegistered);
        }
        const changed = previous?.id !== next?.id || previous?.revision !== next?.revision;
        if (changed || previous?.phase !== next?.phase) {
          ink.current = null;
          submission.current = uuid();
          setSwitchNotice(Boolean(previous && next && previous.id === next.id && changed));
          setError("");
          touch();
        }
        if (previous?.protected && !next?.protected) touch();
        current.current = next;
        setStatus(response);
        setOffline(false);
        setWarning("");
        if (!next) {
          setBlocked(false);
          if (previous) again = true;
          return;
        }
        const hold = next.hold === "REQUESTED";
        const protect = !next.protected && Date.now() - lastInput.current >= response.minutes * 60000;
        setBlocked(next.protected || hold || protect);
        if ((hold || protect) && !submitting.current) {
          const payload = next.phase === "SIGN" && ink.current ? {strokes: ink.current} : null;
          await device(auth, stamp(next) + (hold ? "/hold" : "/protect"), "POST", payload, signal);
          again = true;
        }
      } catch (e) {
        if (stopped) return;
        if (e.code === "TRANSPORT_DEVICE") {
          stopped = true;
          current.current = ink.current = null;
          setStatus(null);
          setToken(null);
          setWarning(e.message);
        } else {
          setOffline(true);
          if (Date.now() - lastInput.current > minutes * 60000) setBlocked(true);
          setWarning("연결을 확인하고 있습니다. 진행 중인 화면을 닫지 마세요.");
        }
      } finally {
        polling = false;
        if (!stopped) timer = setTimeout(refresh, again ? 100 : 4000);
        again = false;
      }
    }

    poll.current = refresh;
    const onVisible = () => { if (!document.hidden) refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    timer = setTimeout(refresh, 0);
    return () => {
      stopped = true;
      controller.abort();
      clearTimeout(timer);
      stopSocket?.();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [auth, setError, onArrival]);

  const pair = code => action.run(async () => {
    const result = await device(null, "pair", "POST", {code: code.trim()});
    localStorage.setItem(storageKey, result.token);
    setToken(result.token);
    setWarning("");
  });
  const send = (job, command, body) => action.run(async () => {
    if (current.current?.version !== job.version || current.current?.id !== job.id) throw new Error("업무가 변경되었습니다.");
    submitting.current = true;
    setSaving(true);
    try {
      await device(auth, stamp(job) + "/" + command, "POST", body);
      if (command === "submit") {
        ink.current = null;
        setSavedJob(job.id);
      }
      setBlocked(true);
    } finally {
      submitting.current = false;
      setSaving(false);
      poll.current?.();
    }
  });
  return { auth, status, ink, touch, blocked, offline, saving, switchNotice, dismiss: () => setSwitchNotice(false),
    refresh: () => poll.current?.(),
    savedJob, pair, busy: action.busy, error: action.error || warning, send,
    submit: job => send(job, "submit", {submissionId: submission.current, strokes: ink.current}),
  };
}
