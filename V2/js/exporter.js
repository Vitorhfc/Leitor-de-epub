import { state } from './state.js';
import { tagById } from './tags.js';
import { toast } from './ui.js';
import { $, HL_COLORS, download, esc, fmtDate, slug, textNodes } from './utils.js';

const XHTML = 'http://www.w3.org/1999/xhtml';
const SECTION_FILE = /\.(x?html?)$/i;

const css = () => `
mark.mg-hl{background:none;color:inherit}
${Object.entries(HL_COLORS).map(([n, c]) => `mark.mg-highlight.mg-${n}{background:${c}88}mark.mg-underline.mg-${n}{border-bottom:2px solid ${c}}`).join('')}
.mg-q{border-left:3px solid #7a1f33;margin:1em 0;padding-left:.8em}
.mg-meta{font-size:.8em;opacity:.7}`;

//#region EPUB
function wrapHighlight(doc, h) {
  for (const { node, start } of textNodes(doc.body)) {
    const end = start + node.data.length;
    if (end <= h.start || start >= h.end) continue;
    const from = Math.max(h.start, start) - start;
    const to = Math.min(h.end, end) - start;
    const part = from > 0 ? node.splitText(from) : node;
    if (to - from < part.data.length) part.splitText(to - from);
    const mark = doc.createElementNS(XHTML, 'mark');
    mark.setAttribute('class', `mg-hl mg-${h.type} mg-${h.color}`);
    mark.setAttribute('data-id', h.id);
    part.replaceWith(mark);
    mark.append(part);
  }
}

function notesChapter() {
  const items = state.highlights.map((h) => {
    const tags = h.tags.map(tagById).filter(Boolean).map((t) => esc(t.name)).join(', ');
    return `<section><blockquote class="mg-q">${esc(h.text)}</blockquote>${h.note ? `<p>${esc(h.note)}</p>` : ''}<p class="mg-meta">${fmtDate(h.created)}${tags ? ` · ${tags}` : ''}</p></section>`;
  });
  return `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="${XHTML}" lang="pt-BR"><head><meta charset="utf-8"/><title>Minhas anotações</title><style>${css()}</style></head>
<body><h1>Minhas anotações</h1>${items.join('')}</body></html>`;
}

function registerChapter(opf) {
  if (opf.querySelector('item[id="mg-notas"]')) return;
  const manifest = opf.querySelector('manifest');
  const ns = manifest.namespaceURI;
  const item = opf.createElementNS(ns, 'item');
  item.setAttribute('id', 'mg-notas');
  item.setAttribute('href', 'mg-notas.xhtml');
  item.setAttribute('media-type', 'application/xhtml+xml');
  manifest.append(item);
  const ref = opf.createElementNS(ns, 'itemref');
  ref.setAttribute('idref', 'mg-notas');
  opf.querySelector('spine').append(ref);
}

export async function exportEpub() {
  const zip = await JSZip.loadAsync(state.buffer);
  const parser = new DOMParser();
  const serializer = new XMLSerializer();

  const container = parser.parseFromString(await zip.file('META-INF/container.xml').async('string'), 'text/xml');
  const opfPath = container.querySelector('rootfile').getAttribute('full-path');
  const dir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';

  const byHref = new Map();
  state.highlights.forEach((h) => byHref.set(decodeURI(h.href), [...(byHref.get(decodeURI(h.href)) || []), h]));

  for (const file of zip.file(SECTION_FILE)) {
    const doc = parser.parseFromString(await file.async('string'), 'application/xhtml+xml');
    if (doc.querySelector('parsererror') || !doc.body) continue;

    const old = doc.querySelectorAll('mark.mg-hl');
    old.forEach((m) => m.replaceWith(...m.childNodes));
    doc.getElementById('mg-css')?.remove();

    const list = byHref.get(file.name.slice(dir.length)) || [];
    if (!list.length && !old.length) continue;

    list.forEach((h) => wrapHighlight(doc, h));
    if (list.length) {
      const style = doc.createElementNS(XHTML, 'style');
      style.id = 'mg-css';
      style.textContent = css();
      (doc.querySelector('head') || doc.documentElement).append(style);
    }
    zip.file(file.name, serializer.serializeToString(doc));
  }

  const payload = { app: 'marginalia', version: 1, book: state.meta, tags: state.tags, highlights: state.highlights };
  zip.file('META-INF/anotacoes.json', JSON.stringify(payload, null, 1));

  if (state.highlights.length) {
    zip.file(`${dir}mg-notas.xhtml`, notesChapter());
    const opf = parser.parseFromString(await zip.file(opfPath).async('string'), 'application/xml');
    registerChapter(opf);
    zip.file(opfPath, serializer.serializeToString(opf));
  }

  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip', compression: 'DEFLATE' });
  download(blob, `${slug(state.meta.title)}-anotado.epub`);
}
//#endregion

//#region Markdown e JSON
function exportMarkdown() {
  const body = state.highlights.map((h) => {
    const tags = h.tags.map(tagById).filter(Boolean).map((t) => `#${t.name.replace(/\s+/g, '-')}`).join(' ');
    return `> ${h.text.replace(/\s+/g, ' ')}\n\n${h.note ? `${h.note}\n\n` : ''}*${fmtDate(h.created)}* ${tags}\n`;
  });
  const md = `# ${state.meta.title}\n\n${state.meta.author}\n\n${body.join('\n---\n\n')}`;
  download(new Blob([md], { type: 'text/markdown' }), `${slug(state.meta.title)}-anotacoes.md`);
}

function exportJson() {
  const payload = { app: 'marginalia', version: 1, book: state.meta, tags: state.tags, highlights: state.highlights };
  download(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `${slug(state.meta.title)}-anotacoes.json`);
}
//#endregion

export function initExport() {
  const dialog = $('#export');
  $('#btn-export').onclick = () => dialog.showModal();
  dialog.onclick = async (e) => {
    if (e.target === dialog) return dialog.close();
    const format = e.target.closest('[data-fmt]')?.dataset.fmt;
    if (!format) return;
    try {
      if (format === 'epub') await exportEpub();
      else if (format === 'md') exportMarkdown();
      else exportJson();
      dialog.close();
      toast('Exportação concluída.');
    } catch (err) {
      console.error(err);
      toast('Não foi possível exportar. Tente novamente.', 'error');
    }
  };
}
