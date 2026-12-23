import Button from "../../../components/Button";
import Modal from "../../../components/Modal";

// 객체 URL을 넘긴 경우 연 쪽에서 닫을 때 해제한다.
export default function Preview({ file, close }) {
  return <Modal title={file.title} size="xl" onClose={close}
    footer={<>
      {file.download && <Button as="a" href={file.downloadUrl ?? file.url} download={file.download}>PDF 다운로드</Button>}
      <Button as="a" href={file.url} target="_blank" rel="noreferrer" variant="outline">새 창에서 인쇄</Button>
      <Button variant="secondary" onClick={close}>닫기</Button>
    </>}>
    <iframe title={file.title} className="h-[65vh] w-full" src={file.url} />
  </Modal>;
}
