import Pagination from "../../../components/Pagination";
import { formatDateTime, getRoleLabel, RETURN_LINK_VALID_HOURS, ROLES } from "../constants";
import StatusPanel from "./StatusPanel";

export default function MemberManagement({
  members,
  loading,
  error,
  totalElements,
  nameInput,
  roleInput,
  onNameChange,
  onRoleFilterChange,
  onSearch,
  onReset,
  onRoleChange,
  onDelete,
  onCreateReturnLink,
  returnLink,
  onCloseReturnLink,
  onCopy,
  copyMessage,
  busyId,
  pagination,
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">회원 관리</h2>
        <p className="mt-1 text-sm text-slate-500">
          가입한 회원을 검색하고 권한을 변경하거나 삭제할 수 있습니다.
          브라우저 기록을 지워 접속이 끊긴 회원에게는 재접속 링크를 보내주세요.
        </p>
      </div>

      <form
        onSubmit={onSearch}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[160px_1fr_auto]"
      >
        <select
          value={roleInput}
          onChange={(event) => onRoleFilterChange(event.target.value)}
          aria-label="회원 권한 검색"
          className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="">모든 권한</option>
          {ROLES.map((role) => (
            <option key={role.value} value={role.value}>{role.label}</option>
          ))}
        </select>
        <input
          type="search"
          value={nameInput}
          onChange={(event) => onNameChange(event.target.value)}
          placeholder="회원명으로 검색"
          aria-label="회원명 검색"
          className="h-11 rounded-xl border border-slate-200 px-4 text-sm outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onReset}
            className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            초기화
          </button>
          <button
            type="submit"
            className="h-11 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white hover:bg-blue-700"
          >
            검색
          </button>
        </div>
      </form>

      {returnLink && (
        <div className="flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-emerald-700">
              &apos;{returnLink.memberName}&apos; 회원의 재접속 링크가 발급되었습니다
              ({RETURN_LINK_VALID_HOURS}시간 동안 1회 사용)
            </p>
            <input
              readOnly
              value={returnLink.url}
              onFocus={(event) => event.target.select()}
              aria-label="발급된 재접속 링크"
              className="mt-1 w-full bg-transparent text-sm text-emerald-900 outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!returnLink.url}
              onClick={() => onCopy(returnLink.url)}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              복사
            </button>
            <button
              type="button"
              onClick={onCloseReturnLink}
              className="rounded-lg border border-emerald-200 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              닫기
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="font-bold text-slate-800">회원 목록</h3>
          <span className="text-sm text-slate-500">총 {totalElements}명</span>
        </div>

        {loading || error || members.length === 0 ? (
          <StatusPanel
            loading={loading}
            error={error}
            emptyMessage="검색 조건에 맞는 회원이 없습니다."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">회원명</th>
                  <th className="px-5 py-3">현재 권한</th>
                  <th className="px-5 py-3">가입일</th>
                  <th className="px-5 py-3 text-right">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => {
                  const isBusy = busyId === member.id;
                  return (
                    <tr key={member.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-800">{member.name}</p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {member.email ?? `회원 ID ${member.id}`}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
                          member.role === "ADMIN"
                            ? "bg-violet-50 text-violet-700"
                            : "bg-blue-50 text-blue-700"
                        }`}>
                          {getRoleLabel(member.role)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-500">
                        {formatDateTime(member.createdAt ?? member.joinedAt)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <select
                            value={member.role}
                            disabled={isBusy}
                            onChange={(event) => onRoleChange(member, event.target.value)}
                            aria-label={`${member.name} 권한 변경`}
                            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 disabled:opacity-50"
                          >
                            {ROLES.map((role) => (
                              <option key={role.value} value={role.value}>{role.label}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onCreateReturnLink(member)}
                            className="h-9 whitespace-nowrap rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                          >
                            재접속 링크
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onDelete(member)}
                            className="h-9 rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            삭제
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {copyMessage && (
        <div role="status" className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-xl">
          {copyMessage}
        </div>
      )}

      <Pagination {...pagination} />
    </section>
  );
}
