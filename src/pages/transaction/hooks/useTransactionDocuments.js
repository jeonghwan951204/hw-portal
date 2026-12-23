import { useEffect, useRef, useState } from "react";
import { uploadStoredFile } from "../../../utils/fileUpload";
import {
  attachTransactionDocument,
  fetchTransactionDocuments,
  fetchTransactionDocumentUrls,
} from "../api/transactionApi";

function download(url) {
  const link = document.createElement("a");
  link.href = url;
  link.referrerPolicy = "no-referrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function useTransactionDocuments(transactionId) {
  const [files, setFiles] = useState(null);
  const [added, setAdded] = useState([]);
  const [listError, setListError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [batches, setBatches] = useState({});
  const [openingFileId, setOpeningFileId] = useState(null);
  const [openError, setOpenError] = useState(null);
  const [preview, setPreview] = useState(null);
  const uploading = useRef(new Set());
  const opening = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchTransactionDocuments(transactionId, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setFiles(result);
      setListError("");
    }).catch(error => {
      if (!controller.signal.aborted) setListError(error.message);
    });
    return () => controller.abort();
  }, [transactionId, refresh]);

  const upload = async (category, entries) => {
    if (!entries.length || uploading.current.has(category)) return;
    uploading.current.add(category);
    setBatches(current => ({ ...current, [category]: { busy: true, failed: [] } }));
    const failed = [];
    try {
      for (const entry of entries) {
        let fileId = entry.fileId;
        try {
          fileId ??= await uploadStoredFile(entry.file);
          const document = await attachTransactionDocument(transactionId, category, fileId);
          setAdded(current => current.some(file => file.fileId === document.fileId) ? current : [...current, document]);
        } catch (error) {
          failed.push({ file: entry.file, fileId, message: error.message });
        }
      }
    } finally {
      uploading.current.delete(category);
      setBatches(current => ({ ...current, [category]: { busy: false, failed } }));
    }
  };

  const openFile = async file => {
    if (opening.current) return;
    opening.current = true;
    setOpeningFileId(file.fileId);
    setOpenError(null);
    try {
      const { downloadUrl, previewUrl } = await fetchTransactionDocumentUrls(transactionId, file.fileId);
      if (previewUrl) {
        setPreview({ title: file.fileName, url: previewUrl, download: file.fileName, downloadUrl });
      } else {
        download(downloadUrl);
      }
    } catch (error) {
      setOpenError({ category: file.category, message: error.message });
    } finally {
      opening.current = false;
      setOpeningFileId(null);
    }
  };

  const listedIds = new Set(files?.map(file => file.fileId));
  return {
    documents: [...(files ?? []), ...added.filter(file => !listedIds.has(file.fileId))],
    loading: files == null && !listError,
    listError,
    refresh,
    reload: () => setRefresh(current => current + 1),
    batches,
    upload,
    openFile,
    openingFileId,
    openError,
    preview,
    closePreview: () => setPreview(null),
  };
}
