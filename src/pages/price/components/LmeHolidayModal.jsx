import Modal from "../../../components/Modal";
import { useLmeHolidays } from "../hooks/useLmeHolidays";

export default function LmeHolidayModal({ onClose }) {
  const { year, setYear, years, holidays, loading, failed } = useLmeHolidays();

  return (
    <Modal title="LME 휴장일" onClose={onClose}>
      <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
        조회 연도
        <select
          value={year}
          onChange={(event) => setYear(event.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5"
        >
          {years.map((option) => (
            <option key={option} value={option}>{option}년</option>
          ))}
        </select>
      </label>

      {loading ? (
        <p role="status" className="py-8 text-center text-sm text-slate-500">휴장일을 불러오는 중입니다.</p>
      ) : failed ? (
        <p role="alert" className="py-8 text-center text-sm text-red-600">휴장일을 불러오지 못했습니다.</p>
      ) : holidays.length === 0 ? (
        <p role="status" className="py-8 text-center text-sm text-slate-500">{year}년에 등록된 휴장일이 없습니다.</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-2.5">날짜</th>
                <th scope="col" className="px-4 py-2.5">휴일명</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {holidays.map(({ holiday, name }) => (
                <tr key={holiday}>
                  <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">
                    <time dateTime={holiday}>{holiday}</time>
                  </td>
                  <td className="px-4 py-2.5">{name || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
