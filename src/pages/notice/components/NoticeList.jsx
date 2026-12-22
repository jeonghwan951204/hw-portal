import { Link } from "react-router-dom";
import Pagination from "../../../components/Pagination";

export default function NoticeList({ data, onPageChange }) {
  if (!data.items.length) {
    return <p className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">등록된 공지사항이 없습니다.</p>;
  }

  return (
    <>
      <ul aria-label="공지사항 목록" className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
        {data.items.map(({ noticeId, title, authorName, createdAt }) => (
          <li key={noticeId}>
            <Link
              to={`/notice/${noticeId}`}
              className="grid gap-x-5 gap-y-1 px-4 py-3.5 hover:bg-slate-50 sm:grid-cols-[minmax(0,1fr)_minmax(5rem,auto)_auto] sm:items-center"
            >
              <span className="break-words text-sm font-semibold text-slate-900">{title}</span>
              <span className="text-xs text-slate-500 sm:text-right">{authorName}</span>
              <time dateTime={createdAt} className="text-xs tabular-nums text-slate-500">{createdAt.slice(0, 10)}</time>
            </Link>
          </li>
        ))}
      </ul>
      <Pagination totalPages={data.totalPages} currentPage={data.page} onPageChange={onPageChange} />
    </>
  );
}
