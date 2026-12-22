import { Link, useParams, useSearchParams } from "react-router-dom";
import Button from "../../components/Button";
import ConfirmModal from "../../components/ConfirmModal";
import PageContainer from "../../components/PageContainer";
import PageHeader from "../../components/PageHeader";
import { getNotice, getNotices } from "./api/noticesApi";
import NoticeForm from "./components/NoticeForm";
import NoticeList from "./components/NoticeList";
import NoticeState from "./components/NoticeState";
import { useNoticeActions } from "./hooks/useNoticeActions";
import { useNoticeBody } from "./hooks/useNoticeBody";
import { useNoticeQuery } from "./hooks/useNoticeQuery";
import "./notice.css";

export default function NoticePage() {
  const [params, setParams] = useSearchParams();
  const requestedPage = Number(params.get("page"));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 2147483647 ? requestedPage : 1;
  const { data, error, retry } = useNoticeQuery(getNotices, page);
  return (
    <PageContainer>
      <PageHeader title="공지사항" actions={<Button as={Link} to="/notice/new">공지사항 등록</Button>} />
      <NoticeState error={error} retry={retry}>
        {data && <NoticeList data={data} onPageChange={(next) => setParams({ page: String(next) })} />}
      </NoticeState>
    </PageContainer>
  );
}

export function NoticeDetailPage() {
  const { id } = useParams();
  const { data, error, retry } = useNoticeQuery(getNotice, id);
  const { html, imageError } = useNoticeBody(data);
  const { remove, pending, error: deleteError, confirmModal } = useNoticeActions(id);
  return (
    <PageContainer>
      <PageHeader title="공지사항" actions={<Button as={Link} to="/notice" variant="secondary">목록</Button>} />
      <NoticeState error={error} retry={retry}>
        {data && (
          <article className="rounded-lg border border-slate-200 bg-white">
            <header className="border-b border-slate-200 px-5 py-4">
              <h2 className="break-words text-xl font-bold text-slate-900">{data.summary.title}</h2>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                <span>{data.summary.authorName}</span>
                <time dateTime={data.summary.createdAt}>{data.summary.createdAt.slice(0, 10)}</time>
              </div>
            </header>
            {html !== undefined
              ? <div className="notice-content px-5 py-6" dangerouslySetInnerHTML={{ __html: html }} />
              : <p className="p-5 text-sm text-slate-500" role="status">본문을 불러오는 중입니다.</p>}
            {imageError && <p className="px-5 pb-4 text-sm text-amber-800" role="status">일부 본문 이미지를 불러오지 못했습니다.</p>}
            {data.canManage && (
              <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 p-4">
                {deleteError && <p className="mr-auto text-sm text-red-700" role="alert">{deleteError}</p>}
                <Button as={Link} to={`/notice/${id}/edit`} variant="secondary">수정</Button>
                <Button onClick={remove} disabled={pending} variant="dangerOutline">삭제</Button>
              </footer>
            )}
          </article>
        )}
      </NoticeState>
      <ConfirmModal {...confirmModal} />
    </PageContainer>
  );
}

function ExistingNoticeForm({ id }) {
  const { data, error, retry } = useNoticeQuery(getNotice, id);
  const { html, imageError } = useNoticeBody(data?.canManage ? data : undefined);
  if (data && !data.canManage) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700">
        <p role="status">본인이 작성한 공지사항만 수정할 수 있습니다.</p>
        <Button as={Link} to={`/notice/${id}`} variant="secondary">공지사항 보기</Button>
      </div>
    );
  }
  return (
    <NoticeState error={error} retry={retry}>
      {html !== undefined ? <NoticeForm summary={data.summary} html={html} imageError={imageError} /> : null}
    </NoticeState>
  );
}

export function NoticeFormPage() {
  const { id } = useParams();
  return (
    <PageContainer>
      <PageHeader title={id ? "공지사항 수정" : "공지사항 등록"} />
      {id ? <ExistingNoticeForm key={id} id={id} /> : <NoticeForm />}
    </PageContainer>
  );
}
