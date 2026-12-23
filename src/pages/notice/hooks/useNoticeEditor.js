import { useEffect, useMemo, useRef, useState } from "react";
import { LIST_INDENT, noticeListItem, renderNoticeMarkdown } from "../utils/markdown";
import { imageMarkdown, readNoticeSource } from "../utils/noticeSource";

const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif"];

function createImageId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function useNoticeEditor(initialHtml) {
  const inputRef = useRef(null);
  const uploadUrlsRef = useRef(new Set());
  const [initial] = useState(() => readNoticeSource(initialHtml));
  const [source, setSource] = useState(initial.source);
  const [uploads, setUploads] = useState(() => new Map());
  const [editorError, setEditorError] = useState("");

  useEffect(() => {
    const urls = uploadUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const rendered = useMemo(() => {
    const bodyHtml = source === initial.source ? initial.bodyHtml : renderNoticeMarkdown(source);
    const template = document.createElement("template");
    template.innerHTML = bodyHtml;
    const imageIds = new Set();
    const files = new Map();
    for (const image of template.content.querySelectorAll("img[data-image-id]")) {
      const id = image.dataset.imageId;
      imageIds.add(id);
      const upload = uploads.get(id);
      const url = upload?.url ?? initial.imageUrls.get(id);
      if (upload) files.set(id, upload.file);
      if (url) image.src = url;
    }
    return {
      bodyHtml,
      previewHtml: template.innerHTML,
      files,
      imageIds,
      hasContent: Boolean(template.content.textContent.trim() || imageIds.size),
    };
  }, [source, initial, uploads]);

  function replaceSelection(text, { block = false, selectionStart, selectionEnd } = {}) {
    const input = inputRef.current;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const before = source.slice(0, start);
    const after = source.slice(end);
    const prefix = block && before.trim() && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const suffix = block && !after.startsWith("\n\n") ? (after.startsWith("\n") ? "\n" : "\n\n") : "";
    setSource(before + prefix + text + suffix + after);
    window.requestAnimationFrame(() => {
      if (inputRef.current !== input) return;
      input.focus();
      input.setSelectionRange(
        start + prefix.length + (selectionStart ?? text.length + suffix.length),
        start + prefix.length + (selectionEnd ?? text.length + suffix.length),
      );
    });
  }

  function formatSelection(marker, placeholder) {
    const input = inputRef.current;
    const selected = source.slice(input.selectionStart, input.selectionEnd);
    const text = selected || placeholder;
    replaceSelection(marker + text + marker, {
      selectionStart: marker.length,
      selectionEnd: marker.length + text.length,
    });
  }

  function insertTable(rows, columns) {
    const headings = Array.from({ length: columns }, (_, index) => `열 ${index + 1}`);
    const row = (cells) => `| ${cells.join(" | ")} |`;
    const lines = [row(headings), row(Array(columns).fill("---")), ...Array(rows - 1).fill(row(Array(columns).fill(" ")))];
    replaceSelection(lines.join("\n"), { block: true, selectionStart: 2, selectionEnd: 2 + headings[0].length });
  }

  function insertImages(files) {
    if (!files.length) return;

    if (rendered.imageIds.size + files.length > MAX_IMAGES) {
      setEditorError("이미지는 최대 5장까지 넣을 수 있습니다.");
      return;
    }
    if (files.some((file) => !IMAGE_TYPES.includes(file.type) || !file.size || file.size > MAX_IMAGE_BYTES)) {
      setEditorError("3MB 이하의 JPG, PNG, GIF 이미지를 선택해 주세요.");
      return;
    }

    const nextUploads = new Map(uploads);
    const snippets = files.map((file) => {
      const id = createImageId();
      const upload = { file, url: URL.createObjectURL(file) };
      uploadUrlsRef.current.add(upload.url);
      nextUploads.set(id, upload);
      return imageMarkdown(id, file.name || "본문 이미지");
    });
    setUploads(nextUploads);
    replaceSelection(snippets.join("\n\n"), { block: true });
    setEditorError("");
  }

  function onPaste(event) {
    const images = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith("image/"));
    if (!images.length) return;
    event.preventDefault();
    insertImages(images);
  }

  function onKeyDown(event) {
    if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    const input = event.currentTarget;
    const { selectionStart, selectionEnd } = input;
    const lineStart = selectionStart === 0 ? 0 : source.lastIndexOf("\n", selectionStart - 1) + 1;
    const nextBreak = source.indexOf("\n", lineStart);
    const lineEnd = nextBreak < 0 ? source.length : nextBreak;
    if (selectionEnd > lineEnd) return;

    const line = source.slice(lineStart, lineEnd);
    const item = noticeListItem(line);
    const previousLineStart = lineStart <= 1 ? 0 : source.lastIndexOf("\n", lineStart - 2) + 1;
    const previousItem = lineStart > 0 ? noticeListItem(source.slice(previousLineStart, lineStart - 1)) : null;
    if (!item) {
      if (line.trim() || !previousItem || event.shiftKey) return;
      event.preventDefault();
      const marker = previousItem.tag === "ol" ? "1. " : "- ";
      input.setRangeText(" ".repeat(previousItem.indent) + LIST_INDENT + marker, lineStart, lineEnd, "end");
      setSource(input.value);
      return;
    }
    if (event.shiftKey ? item.indent === 0 : !previousItem || item.indent > previousItem.indent) return;

    event.preventDefault();
    const indent = event.shiftKey ? Math.max(0, item.indent - LIST_INDENT.length) : previousItem.indent + LIST_INDENT.length;
    const whitespace = " ".repeat(indent);
    input.setRangeText(whitespace, lineStart, lineStart + item.whitespace.length, "preserve");
    setSource(input.value);
  }

  function readContent() {
    const { bodyHtml, files, hasContent } = rendered;
    return { bodyHtml, files, hasContent };
  }

  return {
    inputRef, source, setSource, previewHtml: rendered.previewHtml, editorError,
    formatSelection, insertTable, insertImages, onPaste, onKeyDown, readContent,
  };
}
