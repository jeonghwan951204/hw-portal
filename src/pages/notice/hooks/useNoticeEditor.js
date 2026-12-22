import { useEffect, useRef, useState } from "react";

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
  const editorRef = useRef(null);
  const selectionRef = useRef(null);
  const imagesRef = useRef(new Map());
  const [editorError, setEditorError] = useState("");

  useEffect(() => {
    const editor = editorRef.current;
    const images = imagesRef.current;
    editor.innerHTML = initialHtml;
    return () => {
      images.forEach(({ url }) => URL.revokeObjectURL(url));
      images.clear();
    };
  }, [initialHtml]);

  function rememberSelection() {
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current.contains(selection.getRangeAt(0).commonAncestorContainer)) {
      selectionRef.current = selection.getRangeAt(0).cloneRange();
    }
  }

  function command(name, value) {
    const editor = editorRef.current;
    editor.focus();
    const selection = window.getSelection();
    const remembered = selectionRef.current;
    if (remembered && editor.contains(remembered.commonAncestorContainer)) {
      selection.removeAllRanges();
      selection.addRange(remembered);
    } else {
      selection.selectAllChildren(editor);
      selection.collapseToEnd();
    }

    document.execCommand(name, false, value);
    rememberSelection();
  }

  function insertTable(rows, columns) {
    const cell = "<td><br></td>";
    const row = `<tr>${cell.repeat(columns)}</tr>`;
    command("insertHTML", `<table><tbody>${row.repeat(rows)}</tbody></table><p><br></p>`);
  }

  function removeTable() {
    const node = selectionRef.current?.startContainer;
    const table = (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest("table");
    if (!table || !editorRef.current.contains(table)) return;
    const range = document.createRange();
    range.selectNode(table);
    selectionRef.current = range;
    command("delete");
  }

  function insertImages(files) {
    if (!files.length) return;

    const images = editorRef.current.querySelectorAll("img[data-image-id]");
    const existingIds = new Set(Array.from(images, (image) => image.dataset.imageId));
    if (existingIds.size + files.length > MAX_IMAGES) {
      setEditorError("이미지는 최대 5장까지 넣을 수 있습니다.");
      return;
    }
    if (files.some((file) => !IMAGE_TYPES.includes(file.type) || !file.size || file.size > MAX_IMAGE_BYTES)) {
      setEditorError("3MB 이하의 JPG, PNG, GIF 이미지를 선택해 주세요.");
      return;
    }

    const markup = files.map((file) => {
      const id = createImageId();
      const url = URL.createObjectURL(file);
      imagesRef.current.set(id, { file, url });
      const image = document.createElement("img");
      image.src = url;
      image.alt = file.name || "본문 이미지";
      image.dataset.imageId = id;
      return `<p>${image.outerHTML}</p>`;
    }).join("");
    command("insertHTML", markup + "<p><br></p>");
    setEditorError("");
  }

  function onPaste(event) {
    event.preventDefault();
    rememberSelection();
    const files = Array.from(event.clipboardData.files);
    if (files.length) insertImages(files);
    else command("insertText", event.clipboardData.getData("text/plain"));
  }

  function readContent() {
    const body = editorRef.current.cloneNode(true);
    const files = new Map();
    for (const image of body.querySelectorAll("img[data-image-id]")) {
      image.removeAttribute("src");
      const pending = imagesRef.current.get(image.dataset.imageId);
      if (pending) files.set(image.dataset.imageId, pending.file);
    }

    return { bodyHtml: body.innerHTML, files, hasContent: Boolean(body.textContent.trim() || body.querySelector("img")) };
  }

  return { editorRef, editorError, rememberSelection, command, insertTable, removeTable, insertImages, onPaste, readContent };
}
