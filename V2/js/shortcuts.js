import { state, on } from './state.js';
import { next, prev } from './reader.js';
import { grifar, hideMenu, lastSelection } from './selection.js';
import { showSheet, hideSheet } from './ui.js';
import { $ } from './utils.js';

function onKey(e) {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const ctrl = e.ctrlKey || e.metaKey;

  if (e.key === 'ArrowRight' || e.key === 'PageDown') next();
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') prev();
  else if (e.key === 'h') grifar();
  else if (e.key === 'n') grifar('highlight', true);
  else if (ctrl && e.key === 'f') {
    e.preventDefault();
    showSheet('notes', false);
    $('#q').focus();
  } else if (e.key === 'Escape') {
    hideMenu();
    hideSheet();
  }
}

export function initShortcuts() {
  addEventListener('keydown', onKey);

  let startX = 0;
  let startY = 0;
  on('book-ready', () => {
    const r = state.rendition;
    r.on('keydown', onKey);
    r.on('touchstart', (e) => {
      startX = e.changedTouches[0].screenX;
      startY = e.changedTouches[0].screenY;
    });
    r.on('touchend', (e) => {
      const dx = e.changedTouches[0].screenX - startX;
      const dy = e.changedTouches[0].screenY - startY;
      const swipe = Math.abs(dx) > 60 && Math.abs(dy) < 40;
      if (swipe && state.settings.flow === 'paginated' && !lastSelection()) dx < 0 ? next() : prev();
    });
  });
}
