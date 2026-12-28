import { useState } from "react";
import DispatchModal from "../transport/components/DispatchModal";
import Button from "../../components/Button";
import PageContainer from "../../components/PageContainer";
import PageHeader from "../../components/PageHeader";
import Pagination from "../../components/Pagination";
import Toast from "../contract/components/Toast";
import WeighingList from "./components/WeighingList";
import WeighingSyncRequestModal from "./components/WeighingSyncRequestModal";
import WeighingToolbar from "./components/WeighingToolbar";
import { useWeighingList } from "./hooks/useWeighingList";

export default function WeighingPage() {
  const [transport, setTransport] = useState(false);
  const [syncRequestOpen, setSyncRequestOpen] = useState(false);
  const { toolbar, list, pagination, toast } = useWeighingList();

  const closeSyncRequest = () => {
    setSyncRequestOpen(false);
    list.onRetry();
  };

  return (
    <PageContainer>
      <div className="space-y-5" inert={syncRequestOpen || transport}>
        <PageHeader
          title="계근 조회"
          description="계량 내역을 조회하고 행을 눌러 상세정보를 확인합니다."
          actions={<><Button onClick={() => setTransport(true)}>태블릿 전송</Button><Button variant="outline" onClick={() => setSyncRequestOpen(true)}>기간 다시 동기화</Button></>}
        />

        <WeighingToolbar {...toolbar} />
        <WeighingList {...list} />
        <Pagination {...pagination} />
      </div>
      {transport && <DispatchModal onClose={() => setTransport(false)} />}
      {syncRequestOpen && <WeighingSyncRequestModal onClose={closeSyncRequest} />}
      <Toast toast={toast} />
    </PageContainer>
  );
}
