import { state, on } from './state.js';
import { create } from './highlights.js';
import { openEditor } from './notes.js';
import { $ } from './utils.js';

const menu = $('#menu');
let selection = null;
let color = 'yellow';

export const lastSelection = () => selection;

export function hideMenu() {
  menu.hidden = true;
  selection = null;
}

function placeMenu({ rect }) {
  menu.hidden = false;
  const { offsetWidth: w, offsetHeight: h } = menu;
  const above = rect.top - h - 14;
  const top = above > 8 ? above : rect.bottom + 40;
  const left = Math.min(Math.max(8, rect.left + rect.width / 2 - w / 2), innerWidth - w - 8);
  menu.style.cssText = `left:${left}px;top:${top}px`;
  menu.classList.remove('pop');
  void menu.offsetWidth;
  menu.classList.add('pop');
}

export function grifar(type = 'highlight', withNote = false) {
  if (!selection) return;
  const h = create(selection, color, type);
  selection.contents.window.getSelection().removeAllRanges();
  hideMenu();
  if (withNote) openEditor(h.id);
}

export function initSelection() {
  menu.onclick = (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.color) {
      color = btn.dataset.color;
      grifar();
    } else if (btn.dataset.act === 'underline') grifar('underline');
    else if (btn.dataset.act === 'note') grifar('highlight', true);
  };

  on('book-ready', () => {
    state.rendition.on('selected', (cfi, contents) => {
      const range = contents.range(cfi);
      if (!range || range.collapsed) return;
      const frame = contents.document.defaultView.frameElement.getBoundingClientRect();
      const r = range.getBoundingClientRect();
      selection = {
        cfi, contents, range,
        rect: { top: r.top + frame.top, bottom: r.bottom + frame.top, left: r.left + frame.left, width: r.width },
      };
      placeMenu(selection);
    });
    state.rendition.on('click', () => {
      if (selection?.contents.window.getSelection().isCollapsed) hideMenu();
    });
  });
}
