import { formatTarget } from "../constants";

// "지금 발송" 결과. 보낼 데이터가 없으면 sent: false 와 skippedReason 이 오고, 보냈으면 발송 대상별 결과가 온다.
export default function SendResultPanel({ result, onClose }) {
  if (!result) return null;

  const { name, sent, content, skippedReason, targets = [] } = result;
  const skipped = !sent && targets.length === 0;
  const failed = targets.filter((target) => !target.sent);
  const tone = sent && failed.length === 0 ? "success" : sent ? "partial" : "fail";

  const title = {
    success: `'${name}' 메시지를 발송했습니다.`,
    partial: `'${name}' 메시지를 일부 발송 대상에만 보냈습니다.`,
    fail: skipped ? `'${name}' 메시지를 발송하지 않았습니다.` : `'${name}' 메시지를 보내지 못했습니다.`,
  }[tone];

  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${
      tone === "success" ? "border-emerald-100 bg-emerald-50" : "border-amber-100 bg-amber-50"
    }`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-sm font-bold ${tone === "success" ? "text-emerald-700" : "text-amber-700"}`}>{title}</p>
          {skipped && (
            <p className="mt-1 text-sm text-amber-700">{skippedReason || "보낼 데이터가 없습니다."}</p>
          )}
          {targets.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm">
              {targets.map((target) => (
                <li key={`${target.platform}:${target.channel}`} className={target.sent ? "text-emerald-700" : "text-red-600"}>
                  {target.sent ? "성공" : "실패"} · {formatTarget(target)}
                  {!target.sent && target.error && <span className="break-all"> ({target.error})</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-white/60"
        >
          닫기
        </button>
      </div>
      {sent && content && (
        <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-white px-4 py-3 font-mono text-xs text-slate-700">
          {content}
        </pre>
      )}
    </div>
  );
}
