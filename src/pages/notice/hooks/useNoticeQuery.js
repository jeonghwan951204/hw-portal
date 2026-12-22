import { useEffect, useState } from "react";

export function useNoticeQuery(load, key) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    load(key, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ key, attempt, data });
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ key, attempt, error: error.message });
      },
    );
    return () => controller.abort();
  }, [load, key, attempt]);

  const current = result?.key === key && result?.attempt === attempt ? result : null;
  return { data: current?.data, error: current?.error, retry: () => setAttempt((value) => value + 1) };
}
