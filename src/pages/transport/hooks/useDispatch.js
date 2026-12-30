import { useEffect, useState } from "react";
import { fetchWeighings } from "../../weighing/api/weighingApi";
import { office } from "../api/transport";
import { company, normalize, tabletName, today } from "../constants";
import { useAction, useTransport } from "./useTransport";
import { useConfirm } from "../../../hooks/useConfirm";

const empty = () => ({
  templateOwner: "", additionalTemplateOwner: null, origin: "", destination: "",
  driverId: "", review: true,
});
const driverFields = driverId => ({ driverId });
const linkedPlaceOf = direction => {
  if (direction === "매입" || direction === "입고") return "destination";
  if (direction === "매출" || direction === "출고") return "origin";
  return null;
};
const rowOf = r => ({
  id: r.id, vehicle: r.vehicleNumber, owner: r.ownerCompany, direction: r.type,
  item: r.itemName, net: r.netWeight, first: r.firstWeight, second: r.secondWeight,
  firstAt: r.firstWeighedAt, secondAt: r.secondWeighedAt, counterparty: r.companyName, weighingDate: r.weighedAt,
});
const matches = (a, b) => normalize(a.vehicle) === normalize(b.vehicle) && a.owner === b.owner && a.direction === b.direction;
export function useDispatch() {
  const board = useTransport("transport/board", true);
  const drivers = useTransport(board.data?.owners.length ? "transport/drivers" : null);
  const [date, setDate] = useState(today);
  const [vehicle, setVehicle] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({});
  const [rows, setRows] = useState([]);
  const [draft, setDraft] = useState(empty);
  const [edit, setEdit] = useState(null);
  const [notice, setNotice] = useState("");
  const action = useAction();
  const { confirm, confirmModal } = useConfirm();
  const first = rows[0];
  const transportDate = rows.map(r => r.weighingDate).filter(Boolean).sort()[0] ?? "";
  const canChangeRows = edit?.sheetNumber !== 2;
  const linkedPlace = linkedPlaceOf((first ?? edit?.first)?.direction);
  const form = linkedPlace ? {...draft, [linkedPlace]: company[draft.templateOwner]} : draft;
  const patch = values => setDraft(prev => ({...prev, ...values}));
  const selectDriver = driverId => patch(driverFields(driverId));
  const clear = () => { setRows([]); setEdit(null); setDraft(empty()); action.setError(""); };
  useEffect(() => {
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const data = await fetchWeighings({ dateFrom: date, dateTo: date, vehicleNumber: vehicle, page, size: 15 });
        if (live) setResult({ rows: data.content.map(rowOf), pages: data.totalPages });
      } catch (e) { if (live) setResult({error: e.message}); }
    }, 200);
    return () => { live = false; clearTimeout(timer); };
  }, [date, vehicle, page]);
  const filter = (change, value) => { setResult({}); change(value); setPage(1); };
  const allowed = row => board.data?.owners.includes(row.owner) && (!first || matches(first, row)) && (!edit || matches(edit.first, row));
  const toggle = row => {
    if (!canChangeRows) return;
    setNotice("");
    if (rows.some(r => r.id === row.id)) {
      if (rows.length === 1 && !edit) clear();
      else setRows(rows.filter(r => r.id !== row.id));
      return;
    }
    if (!allowed(row)) return;
    if (!first && !edit) {
      const driver = drivers.data?.find(d => d.vehicles.includes(normalize(row.vehicle)));
      const place = linkedPlaceOf(row.direction);
      patch({ ...driverFields(driver?.id ?? ""), templateOwner: row.owner,
        origin: place === "destination" ? row.counterparty : "",
        destination: place === "origin" ? row.counterparty : "" });
    }
    setRows([...rows, row]);
  };
  const revise = job => action.run(async () => {
    const data = await office("sessions/" + job.id);
    const items = data.rows.map(r => ({
      ...r,
      direction: ({SALE: "매출", PURCHASE: "매입"})[r.direction] || r.direction || "-",
      weighingDate: r.weighingDate ?? (r.secondAt || r.firstAt)?.slice(0, 10) ?? data.date,
    }));
    const templateOwner = data.templateOwner ?? items[0].owner;
    const place = linkedPlaceOf(items[0].direction);
    const previousPlace = place && data[place] !== company[templateOwner] ? data[place] : null;
    setEdit({...job, first: items[0], previousPlace, sheetNumber: data.sheetNumber ?? 1});
    setRows(items);
    setDraft({templateOwner, additionalTemplateOwner: data.additionalTemplateOwner ?? null,
      origin: data.origin, destination: data.destination,
      driverId: data.driverId || "", review: data.review});
    setNotice("수정 중 · " + job.vehicle);
  });
  const send = tablet => action.run(async () => {
    const templateOwners = [form.templateOwner, form.additionalTemplateOwner].filter(Boolean);
    if (!templateOwners.every(code => board.data.owners.includes(code))) throw new Error("사용 권한이 있는 양식 자사를 선택해 주세요.");
    if (!first || !form.origin.trim() || !form.destination.trim()) throw new Error("계근과 상·하차지를 확인해 주세요.");
    const warnings = [];
    if (edit) warnings.push("내용이 변경되면 이전 필기가 삭제되고 다시 서명해야 합니다.");
    if (rows.some(r => r.first == null || r.second == null || !r.firstAt || !r.secondAt ||
        Math.abs(Math.abs(r.second - r.first) - r.net) > 0.0001 ||
        (linkedPlaceOf(r.direction) === "origin" ? r.second < r.first : r.second > r.first))) warnings.push("중량이나 계근 시간에 누락 또는 차이가 있습니다. 원본을 확인하세요.");
    if (new Set(rows.map(r => r.counterparty).filter(Boolean)).size > 1) warnings.push("거래처가 다릅니다. 상·하차지 상호를 확인하세요.");
    if (warnings.length && !await confirm({title:"전송 내용 확인", message:warnings.join("\n"), confirmLabel:"전송"})) return;
    const payload = {...form, driverId: form.driverId || null, recordIds: rows.map(r => r.id),
      vehicle: first.vehicle, owner: first.owner, tabletId: tablet.id, version: edit?.version};
    const submit = rewrite => office(edit ? "sessions/" + edit.id : "sessions", edit ? "PATCH" : "POST", {...payload, rewrite});
    let response;
    try { response = await submit(false); }
    catch (e) {
      if (e.code !== "TRANSPORT_DUPLICATE") throw e;
      if (!await confirm({title: "기존 운송확인증이 있습니다", message: e.message + " 기존 문서는 유지됩니다.", confirmLabel: "다시 작성"})) return;
      response = await submit(true);
    }
    clear();
    const templates = templateOwners.map(code => company[code]).join(" / ");
    const result = tablet.online ? "전송 완료" : "전송 접수 · 태블릿 확인 대기";
    setNotice(response.unchanged ? "내용이 같아 필기를 유지했습니다." : `${first.vehicle} · ${templates} · ${tabletName(tablet.id)} ${result}`);
    board.reload();
  });
  const apply = (job, cmd, target) => action.run(async () => {
    const message = {
      cancel: "미제출 필기를 삭제하고 업무를 취소합니다.",
      delete: job.phase === "REVIEW" ? "보류 자료만 삭제합니다. 저장한 문서는 유지됩니다." : "보류 자료와 미제출 필기를 삭제합니다. 재개할 수 없습니다.",
      finish: job.consentPending
        ? "동의 여부를 기록하지 않고 업무를 종료합니다. 저장한 운송확인증은 유지됩니다."
        : "계근 확인을 종료합니다. 저장한 운송확인증은 유지됩니다.",
      resume: `기사와 태블릿을 확인하세요. ${tabletName(target)}에서 이어서 진행합니다.`,
      unlock: "현재 기사가 맞는지 확인 후 화면을 열어 주세요.",
    }[cmd];
    if (message && !await confirm({title: job.vehicle + " · 운송 업무", message, danger: ["cancel", "delete"].includes(cmd), confirmLabel: "확인"})) return;
    await office("sessions/" + job.id + "/" + cmd, "POST", {version: job.version, tabletId: target});
    if (edit?.id === job.id) clear();
    setNotice(cmd === "hold" ? "보류를 요청했습니다. 임시 저장 후 기기가 대기로 바뀝니다." : "처리했습니다.");
    board.reload();
  });
  return { board, drivers, date, vehicle, page, result, rows, first, transportDate, form, linkedPlace, edit, canChangeRows, notice, action, confirmModal,
    patch, selectDriver, clear, allowed, toggle, revise, send, apply, changePage: p => {setResult({});setPage(p);},
    changeDate: v => filter(setDate, v), changeVehicle: v => filter(setVehicle, v) };
}
