import { useEffect, useState } from "react";
import { formatWeight } from "../../weighing/constants";
import { device } from "../api/transport";
import Button from "../../../components/Button";

function sequential(rows) {
  let previous;
  const result = [];
  for (const row of rows) {
    if (!previous || row.firstAt == null || row.first == null ||
        previous.secondAt !== row.firstAt || previous.second !== row.first) {
      result.push([row.firstAt, row.first, "—", null]);
    }
    result.push([row.secondAt, row.second, row.item, row.net]);
    previous = row;
  }
  return result;
}

const kg = value => Math.round(value * 1000) / 1000;

// 출고는 마지막 차량 중량에서 첫 공차 중량을, 입고는 첫 차량 중량에서 마지막 차량 중량을 뺀다.
// 방향을 모르면 두 중량의 차이를 보여준다.
function totals(entries, direction) {
  const weights = entries.map(([, weight]) => weight).filter(weight => weight != null).map(Number);
  const first = weights[0], last = weights.at(-1);
  const vehicle = weights.length < 2 ? null
    : direction === "SALE" ? kg(last - first)
    : direction === "PURCHASE" ? kg(first - last)
    : kg(Math.abs(first - last));
  const items = kg(entries.reduce((sum, [, , , net]) => sum + (net == null ? 0 : Number(net)), 0));
  return { vehicle, items };
}

export default function Review({ job, model }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const path = job.id + "/" + job.version + "/review";
  useEffect(() => {
    let live = true;
    device(model.auth, path).then(value => { if (live) setData(value); })
      .catch(e => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [model.auth, path, retry]);
  if (!data) return error ? <div>{error} <Button onClick={() => setRetry(n => n + 1)}>다시 조회</Button></div> : <p>계근 내역 조회 중…</p>;
  const entries = sequential(data.rows);
  const total = totals(entries, data.direction);
  return <section className="mx-auto flex h-full max-w-4xl flex-col justify-center-safe gap-5 overflow-y-auto overscroll-none py-6">
    <h2 className="text-2xl font-bold">계근 내역 확인</h2>
    <dl className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-lg sm:grid-cols-3">
      {[["차량번호", data.vehicle], ["거래처", data.counterparties?.join(", ")], ["계근일자", data.dates?.join(", ")]].map(([label, value]) =>
        <div key={label}><dt className="text-sm font-semibold text-slate-500">{label}</dt><dd className="font-bold text-slate-900">{value || "—"}</dd></div>)}
    </dl>
    <div className="overflow-auto overscroll-none rounded-xl border border-slate-200">
      <table className="w-full bg-white text-center text-lg tabular-nums">
        <thead className="bg-blue-50 text-blue-900"><tr>{["계근 시간", "차량 중량", "품목", "실중량"].map(label => <th className="p-4" key={label}>{label}</th>)}</tr></thead>
        <tbody>{entries.map(([at, weight, item, net], i) => <tr className="border-t border-slate-100" key={i}>
          <td className="p-4">{at?.slice(11, 19) || "—"}</td><td>{formatWeight(weight)}</td><td>{item || "—"}</td><td>{formatWeight(net)}</td>
        </tr>)}</tbody>
        <tfoot className="border-t-2 border-blue-200 bg-blue-50 font-bold text-blue-900">
          <tr>
            <td className="p-4">합계</td>
            <td className="p-4">{formatWeight(total.vehicle)}</td>
            <td className="p-4"><span className="text-sm font-medium text-blue-700">품목 합계</span></td>
            <td className="p-4">{formatWeight(total.items)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
    <p>내역이 다르면 확인 전에 직원에게 말씀해 주세요.</p>
    <Button disabled={model.busy} className="!h-14 !text-lg" onClick={() => model.send(job, "review")}>확인</Button>
  </section>;
}
