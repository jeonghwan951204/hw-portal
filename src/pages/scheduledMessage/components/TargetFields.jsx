const INPUT_CLASS =
  "h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

// 메신저별 채널을 골라 발송 대상을 정한다. 같은 본문이 고른 모든 대상으로 나간다.
export default function TargetFields({ messengers, loading, error, count, onToggle, onDraftChange, onDraftAdd }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-bold text-slate-800">발송 대상</h2>
        <span className={`text-xs font-semibold ${count === 0 ? "text-red-600" : "text-slate-500"}`}>
          {count}개 선택
        </span>
      </div>

      {loading ? (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">채널 목록을 불러오는 중입니다.</p>
      ) : (
        <div className="space-y-4">
          {error && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-700">
              채널 목록을 불러오지 못했습니다. 채널 이름을 직접 입력해주세요.
            </p>
          )}

          {messengers.map((messenger) => (
            <div key={messenger.platform}>
              <p className="mb-2 text-sm font-semibold text-slate-700">{messenger.label}</p>

              {messenger.options.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {messenger.options.map(({ channel, selected }) => (
                    <label
                      key={channel}
                      className={`flex h-9 cursor-pointer items-center rounded-lg border px-3 text-sm font-semibold transition-colors ${
                        selected
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => onToggle(messenger.platform, channel)}
                        className="sr-only"
                      />
                      #{channel}
                    </label>
                  ))}
                </div>
              ) : (
                messenger.available && (
                  <p className="text-xs text-slate-400">등록된 채널이 없습니다.</p>
                )
              )}

              {!messenger.available && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={messenger.draft}
                    onChange={(event) => onDraftChange(messenger.platform, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter") return;
                      event.preventDefault();
                      onDraftAdd(messenger.platform);
                    }}
                    placeholder={`${messenger.label} 채널 이름`}
                    className={INPUT_CLASS}
                  />
                  <button
                    type="button"
                    onClick={() => onDraftAdd(messenger.platform)}
                    className="shrink-0 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    추가
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="mt-4 text-xs text-slate-400">
        원하는 채널이 없으면 백엔드 담당자에게 추가를 요청해주세요. 슬랙 채널은 서버에 웹훅을 등록하면 나타납니다.
      </p>
    </section>
  );
}
