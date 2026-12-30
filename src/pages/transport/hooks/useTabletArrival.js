import { useCallback, useEffect, useRef, useState } from "react";
import { useTabletNotifications } from "./useTabletNotifications";

function playBeep(context) {
  const tone = context.createOscillator();
  const volume = context.createGain();
  const start = context.currentTime;
  tone.frequency.value = 740;
  volume.gain.setValueAtTime(0.001, start);
  volume.gain.exponentialRampToValueAtTime(0.2, start + 0.025);
  volume.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
  tone.connect(volume).connect(context.destination);
  tone.start(start);
  tone.stop(start + 0.3);
}

export function useTabletArrival() {
  const notifications = useTabletNotifications();
  const { show } = notifications;
  const audio = useRef(null);
  const noticeTimer = useRef(null);
  const [arrivalId, setArrivalId] = useState(null);
  const [soundOn, setSoundOn] = useState(false);
  const [soundError, setSoundError] = useState("");
  const supported = typeof window.AudioContext === "function";

  const closeAudio = useCallback(() => {
    const context = audio.current;
    audio.current = null;
    context?.close().catch(() => {});
  }, []);

  useEffect(() => () => {
    clearTimeout(noticeTimer.current);
    closeAudio();
  }, [closeAudio]);

  const toggleSound = async () => {
    setSoundError("");
    if (audio.current) {
      closeAudio();
      setSoundOn(false);
      return;
    }
    let context;
    try {
      context = new window.AudioContext();
      audio.current = context;
      if (context.state !== "running") await context.resume();
      if (audio.current !== context) return;
      playBeep(context);
      setSoundOn(true);
    } catch {
      if (context && audio.current !== context) return;
      closeAudio();
      setSoundOn(false);
      setSoundError("알림 소리를 켜지 못했습니다.");
    }
  };

  const notify = useCallback((id, pushRegistered) => {
    setArrivalId(id);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setArrivalId(null), 4000);
    if (!pushRegistered) void show();
    if (audio.current?.state === "running") {
      try {
        playBeep(audio.current);
      } catch {
        setSoundError("알림 소리를 재생하지 못했습니다.");
      }
    }
  }, [show]);

  return { arrivalId, notify, supported, soundOn, soundError, toggleSound, notifications };
}
