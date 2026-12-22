import { useCallback, useEffect, useRef, useState } from "react";
import { request, subscribe } from "../api/transport";

export function useTransport(path, live = false) {
  const [loaded, setLoaded] = useState(null);
  const [error, setError] = useState("");
  const [counter, setCounter] = useState(0);
  const reload = useCallback(() => setCounter(n => n + 1), []);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let running = false;
    async function refresh() {
      if (running) return;
      running = true;
      try {
        const result = await request(path, "GET", null, null, controller.signal);
        if (!controller.signal.aborted) { setLoaded({ path, result }); setError(""); }
      } catch (e) {
        if (!controller.signal.aborted) { setError(e.message); setLoaded(null); }
      } finally { running = false; }
    }
    refresh();
    const timer = live && setInterval(refresh, 6000);
    const stop = live && subscribe(null, refresh);
    return () => { controller.abort(); clearInterval(timer); if (stop) stop(); };
  }, [path, live, counter]);
  return { data: loaded?.path === path ? loaded?.result : null, error, reload };
}

export function useAction() {
  const working = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async fn => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    try { await fn(); } catch (e) { setError(e.message); }
    finally { setBusy(false); working.current = false; }
  };
  return { busy, error, run, setError };
}
