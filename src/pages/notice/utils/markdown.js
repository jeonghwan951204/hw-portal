const HTML_CHARACTERS = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
const INLINE = /\\([\\*_#|!\[\]<>+.)-])|(!\[((?:\\[\\\]|]|[^\]\\\n])*)\]\(([0-9a-f-]{36})\))|(<\/?(?:strong|em|u)>|<br>)|(?<!\*)\*\*([^*\n]+)\*\*(?!\*)|(?<!\w)__([^_\n]+)__(?!\w)|(?<!\*)\*([^*\n]+)\*(?!\*)|(?<!\w)_([^_\n]+)_(?!\w)/g;
const HEADING = /^ {0,3}(#{1,6})[ \t]+(.+)$/;
const LIST_ITEM = /^ {0,3}([-+*]|\d{1,9}[.)])[ \t]+(.+)$/;
export const IMAGE_ID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const LEGACY_BLOCK = /^<(table|ul|ol|p|div|h2|h3)>.*<\/\1>$/;
const BODY_TAGS = new Set("p div br b strong i em u h2 h3 ul ol li table thead tbody tr th td img".split(" "));

function escapeHtml(text) {
  return text.replace(/[&<>]/g, (character) => HTML_CHARACTERS[character]);
}

function inline(text) {
  let html = "";
  let offset = 0;
  for (const match of text.matchAll(INLINE)) {
    const [syntax, escaped, image, alt, imageId, tag, strongStar, strongUnderscore, emphasisStar, emphasisUnderscore] = match;
    html += escapeHtml(text.slice(offset, match.index));
    const strong = strongStar ?? strongUnderscore;
    const emphasis = emphasisStar ?? emphasisUnderscore;
    if (escaped) html += escapeHtml(escaped);
    else if (image && IMAGE_ID.test(imageId)) {
      const label = escapeHtml(alt.replace(/\\([\\\]|])/g, "$1")).replace(/"/g, "&quot;");
      html += `<img data-image-id="${imageId}" alt="${label}">`;
    } else if (tag) html += tag;
    else if (strong && strong.trim() === strong) html += `<strong>${escapeHtml(strong)}</strong>`;
    else if (emphasis && emphasis.trim() === emphasis) html += `<em>${escapeHtml(emphasis)}</em>`;
    else html += escapeHtml(syntax);
    offset = match.index + syntax.length;
  }
  return html + escapeHtml(text.slice(offset));
}

function splitRow(line) {
  const cells = [""];
  for (const [token] of line.trim().matchAll(/\\[\\|]|\||[^\\|]+|\\/g)) {
    if (token === "|") cells.push("");
    else cells[cells.length - 1] += token;
  }
  if (cells.length === 1) return [];
  if (cells[0] === "") cells.shift();
  if (cells.at(-1) === "") cells.pop();
  return cells.map((cell) => cell.trim());
}

function tableHeader(line, delimiter) {
  if (!line.includes("|") || !delimiter?.includes("|")) return null;
  const headers = splitRow(line);
  const separators = splitRow(delimiter);
  return headers.length > 0 && headers.length <= 12 && headers.length === separators.length && separators.every((cell) => /^:?-+:?$/.test(cell))
    ? headers : null;
}

function cleanLegacyBlock(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const element of template.content.querySelectorAll("*")) {
    if (!BODY_TAGS.has(element.localName) || (element.localName === "img" && !IMAGE_ID.test(element.dataset.imageId ?? ""))) {
      element.remove();
      continue;
    }
    for (const { name } of Array.from(element.attributes)) {
      if (element.localName !== "img" || !["alt", "data-image-id"].includes(name)) element.removeAttribute(name);
    }
  }
  return template.innerHTML;
}

const ordered = (marker) => /^\d/.test(marker);

export function renderNoticeMarkdown(markdown) {
  const lines = markdown.split(/\r\n?|\n/);
  const blocks = [];
  let paragraph = [];

  function flushParagraph() {
    if (!paragraph.length) return;
    blocks.push(`<p>${paragraph.map((line) => inline(line)).join("<br>")}</p>`);
    paragraph = [];
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim()) {
      flushParagraph();
      continue;
    }

    if (LEGACY_BLOCK.test(line)) {
      flushParagraph();
      blocks.push(cleanLegacyBlock(line));
      continue;
    }

    const heading = line.match(HEADING);
    const item = line.match(LIST_ITEM);
    const headers = !heading && !item && tableHeader(line, lines[i + 1]);
    if (!heading && !item && !headers) {
      paragraph.push(line);
      continue;
    }

    flushParagraph();
    if (heading) {
      const tag = heading[1].length <= 2 ? "h2" : "h3";
      const text = heading[2].replace(/[ \t]+#+[ \t]*$/, "").trim();
      blocks.push(`<${tag}>${inline(text)}</${tag}>`);
    } else if (item) {
      const isOrdered = ordered(item[1]);
      const tag = isOrdered ? "ol" : "ul";
      const items = [item[2]];
      for (let next = lines[i + 1]?.match(LIST_ITEM); next && ordered(next[1]) === isOrdered; next = lines[i + 1]?.match(LIST_ITEM)) {
        items.push(next[2]);
        i += 1;
      }
      blocks.push(`<${tag}>${items.map((text) => `<li>${inline(text)}</li>`).join("")}</${tag}>`);
    } else {
      const head = headers.map((cell) => `<th>${inline(cell)}</th>`).join("");
      const rows = [];
      i += 1;
      while (lines[i + 1]?.includes("|") && !HEADING.test(lines[i + 1]) && !LIST_ITEM.test(lines[i + 1])) {
        const cells = splitRow(lines[i + 1]);
        if (!cells.length) break;
        rows.push(`<tr>${headers.map((_, column) => `<td>${inline(cells[column] ?? "")}</td>`).join("")}</tr>`);
        i += 1;
      }
      blocks.push(`<table><thead><tr>${head}</tr></thead><tbody>${rows.join("")}</tbody></table>`);
    }
  }
  flushParagraph();
  return blocks.join("");
}
