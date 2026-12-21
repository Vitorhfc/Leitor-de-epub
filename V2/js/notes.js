import { on } from './state.js';
import { get, update, remove } from './highlights.js';
import { renderTagPicker } from './tags.js';
import { $, fmtDate } from './utils.js';

const dialog = $('#editor');
let current = null;
let readTags = () => [];

export function openEditor(id) {
  current = get(id);
  if (!current) return;
  $('#ed-quote').textContent = current.text;
  $('#ed-note').value = current.note;
  $('#ed-date').textContent = `Criado em ${fmtDate(current.created)}`;
  readTags = renderTagPicker($('#ed-tags'), current.tags);
  $('#ed-colors').querySelectorAll('[data-color]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color === current.color)));
  dialog.showModal();
  if (matchMedia('(pointer: fine)').matches) $('#ed-note').focus();
}

export function initNotes() {
  on('open-highlight', openEditor);
  $('#ed-colors').onclick = (e) => {
    const color = e.target.closest('[data-color]')?.dataset.color;
    if (!color) return;
    update(current.id, { color });
    $('#ed-colors').querySelectorAll('[data-color]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color === color)));
  };
  $('#ed-save').onclick = () => {
    update(current.id, { note: $('#ed-note').value.trim(), tags: readTags() });
    dialog.close();
  };
  $('#ed-del').onclick = () => {
    remove(current.id);
    dialog.close();
  };
  $('#ed-cancel').onclick = () => dialog.close();
}
