import { state, on } from './state.js';
import { $, esc, fmtDate, debounce } from './utils.js';
import { jumpTo } from './highlights.js';
import { openEditor } from './notes.js';
import { chip, tagById, renameTag, recolorTag } from './tags.js';
import { goTo } from './reader.js';
import { showSheet, hideSheet } from './ui.js';

const filter = { q: '', kind: 'all', tag: null };
const isMobile = () => innerWidth < 900;

//#region renderização
function tocItems(items) {
  return items
    .map((i) => `<li><button type="button" data-href="${esc(i.href)}">${esc(i.label.trim())}</button>${i.subitems?.length ? `<ol>${tocItems(i.subitems)}</ol>` : ''}</li>`)
    .join('');
}

function renderList() {
  const q = filter.q.toLowerCase();
  const items = state.highlights
    .filter((h) => filter.kind === 'all' || (filter.kind === 'notes' ? h.note : !h.note))
    .filter((h) => !filter.tag || h.tags.includes(filter.tag))
    .filter((h) => !q || `${h.text} ${h.note}`.toLowerCase().includes(q))
    .sort((a, b) => b.created - a.created);

  $('#list').innerHTML = items.length
    ? items
        .map((h) => {
          const tags = h.tags.map(tagById).filter(Boolean).map(chip).join('');
          return `<li><button type="button" class="item ${h.color}" data-id="${h.id}">
            <q>${esc(h.text)}</q>${h.note ? `<p class="note">${esc(h.note)}</p>` : ''}
            <footer>${fmtDate(h.created)} ${tags}</footer></button>
            <button type="button" class="edit" data-edit="${h.id}" aria-label="Editar anotação">✎</button></li>`;
        })
        .join('')
    : '<li class="empty">Nenhuma anotação por aqui. Selecione um trecho do livro para grifar.</li>';

  $('#tagbar').innerHTML = state.tags
    .map((t) => `<button type="button" class="chip${filter.tag === t.id ? ' on' : ''}" data-id="${t.id}" style="--c:${t.color}">${esc(t.name)}</button>`)
    .join('');
}
//#endregion

export function initPanel() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sheet]');
    if (btn) showSheet(btn.dataset.sheet);
  });
  $('#sheet-close').onclick = hideSheet;
  $('.scrim').onclick = hideSheet;
  $('.tabs').onclick = (e) => {
    const btn = e.target.closest('button[data-tab]');
    if (btn) showSheet(btn.dataset.tab, false);
  };

  on('book-ready', () => {
    $('#toc').innerHTML = tocItems(state.toc);
    renderList();
  });
  on('annotations', renderList);

  $('#toc').onclick = (e) => {
    const btn = e.target.closest('[data-href]');
    if (!btn) return;
    goTo(btn.dataset.href);
    if (isMobile()) hideSheet();
  };

  $('#q').oninput = debounce((e) => {
    filter.q = e.target.value;
    renderList();
  }, 150);
  $('#kind').onchange = (e) => {
    filter.kind = e.target.value;
    renderList();
  };

  $('#list').onclick = (e) => {
    const edit = e.target.closest('[data-edit]');
    if (edit) return openEditor(edit.dataset.edit);
    const item = e.target.closest('[data-id]');
    if (!item) return;
    jumpTo(item.dataset.id);
    if (isMobile()) hideSheet();
  };

  const bar = $('#tagbar');
  const tagId = (e) => e.target.closest('[data-id]')?.dataset.id;
  bar.onclick = (e) => {
    const id = tagId(e);
    if (!id) return;
    filter.tag = filter.tag === id ? null : id;
    renderList();
  };
  bar.ondblclick = (e) => {
    const tag = tagById(tagId(e));
    const name = tag && prompt('Renomear etiqueta', tag.name)?.trim();
    if (name) {
      renameTag(tag.id, name);
      renderList();
    }
  };
  bar.oncontextmenu = (e) => {
    const id = tagId(e);
    if (!id) return;
    e.preventDefault();
    recolorTag(id);
    renderList();
  };
}
