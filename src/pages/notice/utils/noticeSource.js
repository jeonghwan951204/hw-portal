import { IMAGE_ID, LIST_INDENT } from "./markdown";

const INLINE_TAGS = { B: "strong", STRONG: "strong", I: "em", EM: "em", U: "u" };

export function imageMarkdown(id, label) {
  const alt = label.replace(/[\r\n]+/g, " ").replace(/[\\\]]/g, "\\$&");
  return `![${alt}](${id})`;
}

function escapeBlockStart(text) {
  return text.replace(/^(\s*(?:\d{1,9})?)([+#.)-])(?=[ \t])/gm, "$1\\$2");
}

function inlineSource(nodes) {
  return Array.from(nodes, (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent.replace(/[\\*_!<>]/g, "\\$&");
    }
    if (node.nodeName === "IMG") return imageMarkdown(node.dataset.imageId, node.alt);
    if (node.nodeName === "BR") return "<br>";
    const tag = INLINE_TAGS[node.nodeName];
    if (!tag) return null;
    const text = inlineSource(node.childNodes);
    if (text === null) return null;
    const adjacentFormat = INLINE_TAGS[node.previousSibling?.nodeName] || INLINE_TAGS[node.nextSibling?.nodeName];
    if (!adjacentFormat && tag !== "u" && text && text.trim() === text && !/[\\*<\n]/.test(text)) {
      const marker = tag === "strong" ? "**" : "*";
      return marker + text + marker;
    }
    return `<${tag}>${text}</${tag}>`;
  }).reduce((text, part) => text === null || part === null ? null : text + part, "");
}

function listSource(list, indent = "") {
  const marker = list.nodeName === "OL" ? "1. " : "- ";
  const lines = [];
  for (const item of list.children) {
    if (item.nodeName !== "LI") return null;
    const nodes = Array.from(item.childNodes);
    const firstList = nodes.findIndex((node) => node.nodeName === "UL" || node.nodeName === "OL");
    const content = inlineSource(firstList < 0 ? nodes : nodes.slice(0, firstList));
    if (content === null || content.includes("\n")) return null;
    lines.push(indent + marker + content);
    if (firstList < 0) continue;
    for (const child of nodes.slice(firstList)) {
      if (child.nodeType === Node.TEXT_NODE && !child.textContent.trim()) continue;
      if (child.nodeName !== "UL" && child.nodeName !== "OL") return null;
      const nested = listSource(child, indent + LIST_INDENT);
      if (nested === null) return null;
      lines.push(nested);
    }
  }
  return lines.join("\n");
}

function blockSource(node) {
  if (node.nodeType === Node.TEXT_NODE) return escapeBlockStart(inlineSource([node]).trim());
  if (node.nodeType !== Node.ELEMENT_NODE || node.nodeName === "BR") return "";
  if (node.nodeName === "IMG") return inlineSource([node]);

  if (node.nodeName === "UL" || node.nodeName === "OL") {
    const list = listSource(node);
    if (list !== null) return list;
  }

  if (node.nodeName === "TABLE") {
    const rows = Array.from(node.rows);
    const header = rows[0];
    const columns = header?.cells.length ?? 0;
    if (columns && columns <= 12 && Array.from(header.cells).every((cell) => cell.tagName === "TH")
      && rows.slice(1).every((row) => row.cells.length === columns && Array.from(row.cells).every((cell) => cell.tagName === "TD"))) {
      const fields = rows.map((row) => Array.from(row.cells, (cell) => inlineSource(cell.childNodes)));
      if (fields.every((row) => row.every((cell) => cell !== null && !cell.includes("\n")))) {
        const asRow = (row) => `| ${row.map((cell) => cell.replaceAll("|", "\\|")).join(" | ")} |`;
        return [asRow(fields[0]), asRow(Array(columns).fill("---")), ...fields.slice(1).map(asRow)].join("\n");
      }
    }
  }

  const text = inlineSource(node.childNodes);
  if (text !== null && (node.nodeName === "H2" || node.nodeName === "H3") && !text.includes("\n")) {
    return (node.nodeName === "H2" ? "## " : "### ") + text;
  }
  if (text !== null && ["P", "DIV"].includes(node.nodeName)) {
    if (!text.replaceAll("<br>", "").trim()) return "";
    return escapeBlockStart(text.replaceAll("<br>", "\n"));
  }
  if (INLINE_TAGS[node.nodeName] && text !== null) return inlineSource([node]);

  // 기본 마크다운으로 표현할 수 없는 기존 구조를 보존한다.
  return node.outerHTML.replaceAll("\n", "&#10;").replaceAll("\r", "&#13;");
}

export function readNoticeSource(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const imageUrls = new Map();
  for (const image of template.content.querySelectorAll("img[data-image-id]")) {
    if (IMAGE_ID.test(image.dataset.imageId) && image.getAttribute("src")?.startsWith("blob:")) {
      imageUrls.set(image.dataset.imageId, image.getAttribute("src"));
    }
    image.removeAttribute("src");
  }
  return {
    bodyHtml: template.innerHTML,
    source: Array.from(template.content.childNodes, blockSource).filter(Boolean).join("\n\n"),
    imageUrls,
  };
}
