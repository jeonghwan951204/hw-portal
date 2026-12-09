import Button from "./Button";
import { useAppUpdate } from "../hooks/useAppUpdate";

// 새 배포가 감지되면 하단에 새로고침 안내를 띄운다.
// (페이지를 이동하면 useAppUpdate 가 알아서 새로고침한다. 한 화면에 오래 머무는 경우용)
export default function AppUpdateWatcher() {
  const { updateAvailable, reload } = useAppUpdate();
  if (!updateAvailable) return null;

  return (
    <div className="fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-lg">
        <span>새 버전이 배포되었습니다.</span>
        <Button size="sm" onClick={reload}>
          새로고침
        </Button>
      </div>
    </div>
  );
}
