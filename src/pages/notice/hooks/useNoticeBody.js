import { useEffect, useState } from "react";
import { getNoticeImage } from "../api/noticesApi";

export function useNoticeBody(notice) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!notice?.imageIds.length) return;
    const controller = new AbortController();
    const urls = new Map();
    const { noticeId } = notice.summary;

    Promise.allSettled(notice.imageIds.map(async (id) => {
      const blob = await getNoticeImage(noticeId, id, controller.signal);
      if (!controller.signal.aborted) urls.set(id, URL.createObjectURL(blob));
    })).then(() => {
      if (controller.signal.aborted) return;

      const template = document.createElement("template");
      template.innerHTML = notice.bodyHtml;
      template.content.querySelectorAll("img[data-image-id]").forEach((image) => {
        const url = urls.get(image.dataset.imageId);
        if (url) image.src = url;
        else image.alt = "불러올 수 없는 이미지";
      });
      setResult({ notice, html: template.innerHTML, imageError: urls.size !== notice.imageIds.length });
    });

    return () => {
      controller.abort();
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [notice]);

  if (!notice?.imageIds.length) return { html: notice?.bodyHtml };
  return result?.notice === notice ? result : {};
}
