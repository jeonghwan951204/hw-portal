import { useState } from "react";
import { office } from "../api/transport";
import { useAction, useTransport } from "./useTransport";

export function useDocumentRecords(doc, attach, onSaved) {
  const [date, setDate] = useState(attach ? doc.date : "");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const path = "documents/" + doc.id + "/records";
  const params = new URLSearchParams({ linked: !attach, page });
  if (date) params.set("date", date);
  const records = useTransport("transport/" + path + "?" + params);
  const action = useAction();

  const changeDate = value => {
    setDate(value);
    setPage(1);
    setSelected([]);
    action.setError("");
  };
  const toggle = id => setSelected(ids => ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id]);
  const save = () => action.run(async () => {
    await office(path + (attach ? "" : "/detach"), "POST", { version: doc.version, recordIds: selected });
    onSaved(selected.length);
  });

  return { date, changeDate, page, setPage, selected, toggle, records, action, save };
}
