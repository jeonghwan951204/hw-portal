import { useEffect, useState } from "react";
import { fetchLmeHolidays } from "../api/priceApi";

const yearFormatter = new Intl.DateTimeFormat("en", { timeZone: "Asia/Seoul", year: "numeric" });

export function useLmeHolidays() {
  const [currentYear] = useState(() => yearFormatter.format(new Date()));
  const [year, setYear] = useState(currentYear);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchLmeHolidays(controller.signal)
      .then((holidays) => {
        if (!controller.signal.aborted) setResult({ holidays });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ holidays: [], failed: true });
      });
    return () => controller.abort();
  }, []);

  const holidays = result?.holidays ?? [];
  const years = [...new Set([currentYear, ...holidays.map(({ holiday }) => holiday.slice(0, 4))])]
    .sort((a, b) => Number(b) - Number(a));

  return {
    year,
    setYear,
    years,
    holidays: holidays.filter(({ holiday }) => holiday.slice(0, 4) === year),
    loading: result === null,
    failed: result?.failed,
  };
}
