import { useEffect, useId, useRef, useState } from "react";
import { input, normalize } from "../constants";

const unassigned = { id: "", name: "기사 미정 · 성명과 전화번호 필기" };

export default function DriverSelect({ drivers, vehicle, value, onSelect }) {
  const id = useId();
  const field = useRef(null);
  const list = useRef(null);
  const [query, setQuery] = useState(null);
  const [active, setActive] = useState(-1);
  const open = query !== null;
  const keyword = normalize(query ?? "");
  const selected = drivers?.find(d => d.id === value) ?? unassigned;
  const label = d => {
    if (!d.id) return d.name;
    const isDefault = vehicle && d.vehicles.includes(normalize(vehicle));
    return d.name + " · " + (d.phone || "번호 미등록") + (isDefault ? " (기본)" : "");
  };
  const options = open ? [unassigned, ...(drivers ?? [])].filter(d =>
    !keyword || [d.name, d.phone, ...(d.vehicles ?? [])].some(v => v && normalize(v).includes(keyword))
  ) : [];

  useEffect(() => {
    if (open && active >= 0) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active, query]);

  const choose = driver => {
    onSelect(driver.id);
    field.current.blur();
  };
  const handleKey = e => {
    if (e.key === "Escape") {
      e.stopPropagation();
      if (!e.nativeEvent.isComposing) field.current.blur();
      return;
    }
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = active + (e.key === "ArrowDown" ? 1 : -1);
      setActive(Math.min(options.length - 1, Math.max(0, next)));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (options[active]) choose(options[active]);
    }
  };

  return <div className="min-w-0 sm:col-span-2">
    <label htmlFor={id}>기사 선택</label>
    <div className="relative">
      <input id={id} ref={field} role="combobox" aria-autocomplete="list" autoComplete="off"
        aria-expanded={open} aria-controls={open ? id + "-list" : undefined}
        aria-activedescendant={options[active] ? id + "-" + active : undefined}
        disabled={!drivers || !vehicle} className={input + " pr-8 disabled:bg-slate-50"}
        placeholder="성명·전화번호·차량번호로 검색"
        value={open ? query : !vehicle ? "계근을 먼저 선택하세요" : label(selected)}
        onFocus={() => { setQuery(""); setActive(-1); }}
        onBlur={() => setQuery(null)}
        onChange={e => { setQuery(e.target.value); setActive(normalize(e.target.value) ? 0 : -1); }}
        onKeyDown={handleKey} />
      <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">▼</span>
      {open && <div className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg">
        <ul id={id + "-list"} ref={list} role="listbox" aria-label="기사 목록" className="max-h-44 overflow-y-auto py-1"
          onMouseDown={e => e.preventDefault()}>
          {options.map((d, i) => <li key={d.id} id={id + "-" + i} role="option" aria-selected={value === d.id}
            onClick={() => choose(d)}
            className={`cursor-pointer px-3 py-2 hover:bg-blue-50 ${active === i ? "bg-blue-50" : ""} ${value === d.id ? "font-bold text-blue-700" : ""}`}>
            {label(d)}
            {!!d.vehicles?.length && <span className="ml-2 text-xs font-normal text-slate-500">{d.vehicles.join(", ")}</span>}
          </li>)}
        </ul>
        {!options.length && <p role="status" className="px-3 pb-3 text-slate-500">검색 결과가 없습니다.</p>}
      </div>}
    </div>
  </div>;
}
