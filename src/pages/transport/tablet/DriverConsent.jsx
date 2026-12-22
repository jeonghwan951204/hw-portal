import { useState } from "react";
import Button from "../../../components/Button";
import Modal from "../../../components/Modal";

const decisions = [
  { value: "AGREED", label: "동의함" },
  { value: "DECLINED", label: "동의하지 않음" },
];

export default function DriverConsent({ job, model }) {
  const [decision, setDecision] = useState("");

  return <Modal title="기사 정보 등록 (선택)" size="lg"
    onSubmit={() => { if (decision && !model.busy) model.send(job, "consent", { decision }); }}
    footer={<Button type="submit" disabled={!decision || model.busy}>
      {model.busy ? "저장 중…" : "계속"}
    </Button>}>
    <p className="text-base text-slate-900">다음 방문부터 성명과 전화번호를 자동으로 입력합니다.</p>
    <div className="space-y-1.5 text-sm text-slate-600">
      <p>수집 항목: 성명, 전화번호, 차량번호</p>
      <p>보유 기간: 최종 방문일로부터 3년 또는 동의 철회 시까지 중 먼저 도래하는 시점</p>
      <p>동의하지 않아도 운송 업무에 불이익은 없습니다. 다음 방문 시 직접 작성해야 합니다.</p>
    </div>
    <fieldset disabled={model.busy} className="flex flex-wrap gap-x-5 gap-y-2">
      <legend className="sr-only">기사 정보 등록 동의 여부</legend>
      {decisions.map(option => <label key={option.value} className="flex min-h-10 cursor-pointer items-center gap-2">
        <input type="radio" name="driver-consent" value={option.value} checked={decision === option.value}
          onChange={e => setDecision(e.target.value)} className="size-5 accent-slate-900" />
        {option.label}
      </label>)}
    </fieldset>
    {model.error && <p role="alert" className="text-sm text-red-700">{model.error}</p>}
  </Modal>;
}
