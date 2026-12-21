export const $ = (selector, root = document) => root.querySelector(selector);

export const HL_COLORS = {
  yellow: '#f2cf4a', green: '#7fc98a', blue: '#79b4e8', pink: '#ef8fb0', orange: '#f2a35e',
};

export const uid = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);

export const fmtDate = (ts) => new Date(ts).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });

export const esc = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const slug = (text) => text.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'livro';

export function debounce(fn, ms = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

export function download(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

//#region âncoras por deslocamento de texto (independentes de marcações no HTML)
export function textNodes(root) {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let pos = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    nodes.push({ node, start: pos });
    pos += node.data.length;
  }
  return nodes;
}

export function offsetsOf(range, body) {
  const head = body.ownerDocument.createRange();
  head.selectNodeContents(body);
  head.setEnd(range.startContainer, range.startOffset);
  const start = head.toString().length;
  return { start, end: start + range.toString().length };
}

export function rangeFromOffsets(body, start, end) {
  const range = body.ownerDocument.createRange();
  let started = false;
  for (const { node, start: pos } of textNodes(body)) {
    const nodeEnd = pos + node.data.length;
    if (!started && start < nodeEnd) {
      range.setStart(node, start - pos);
      started = true;
    }
    if (started && end <= nodeEnd) {
      range.setEnd(node, end - pos);
      return range;
    }
  }
  return null;
}
//#endregion
