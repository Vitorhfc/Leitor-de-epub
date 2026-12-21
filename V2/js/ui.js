import { $ } from './utils.js';

export function toast(message, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 3200);
}

export function showSheet(tab, toggle = true) {
  const sheet = $('#sheet');
  const close = toggle && sheet.dataset.open === 'true' && sheet.dataset.tab === tab;
  sheet.dataset.tab = tab;
  sheet.dataset.open = String(!close);
  sheet.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
}

export const hideSheet = () => ($('#sheet').dataset.open = 'false');
