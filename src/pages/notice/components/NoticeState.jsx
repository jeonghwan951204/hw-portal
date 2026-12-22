import Button from "../../../components/Button";

export default function NoticeState({ error, retry, children }) {
  if (error) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
        {error}
        <Button size="sm" variant="secondary" onClick={retry}>다시 시도</Button>
      </div>
    );
  }
  return children ?? <p className="p-4 text-sm text-slate-500" role="status">공지사항을 불러오는 중입니다.</p>;
}
