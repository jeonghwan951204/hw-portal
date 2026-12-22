import PageContainer from "../../components/PageContainer";
import PageHeader from "../../components/PageHeader";
import Documents from "./components/Documents";

export default function TransportDocumentsPage() {
  return <PageContainer>
    <PageHeader title="운송확인증 관리" description="저장한 문서를 조회하고 계근 연결을 관리합니다." />
    <Documents manage />
  </PageContainer>;
}
