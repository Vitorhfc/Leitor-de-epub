import { state } from './state.js';
import { save } from './storage.js';
import { uid, esc } from './utils.js';

const PALETTE = ['#7a1f33', '#2f6f5e', '#3b5b92', '#7a4a8c', '#a2701a'];

export const persistTags = () => save(`tags:${state.meta.id}`, state.tags);
export const tagById = (id) => state.tags.find((t) => t.id === id);

export function addTag(name) {
  const tag = { id: uid(), name, color: PALETTE[state.tags.length % PALETTE.length] };
  state.tags.push(tag);
  persistTags();
  return tag;
}

export function renameTag(id, name) {
  tagById(id).name = name;
  persistTags();
}

export function recolorTag(id) {
  const tag = tagById(id);
  tag.color = PALETTE[(PALETTE.indexOf(tag.color) + 1) % PALETTE.length];
  persistTags();
}

export const chip = (t) => `<span class="chip" style="--c:${t.color}">${esc(t.name)}</span>`;

/* Renderiza o seletor de etiquetas e devolve uma função que lê a seleção atual. */
export function renderTagPicker(el, selected) {
  const chosen = new Set(selected);
  const draw = () => {
    el.innerHTML =
      state.tags
        .map((t) => `<button type="button" class="chip${chosen.has(t.id) ? ' on' : ''}" data-id="${t.id}" style="--c:${t.color}">${esc(t.name)}</button>`)
        .join('') + '<input class="tag-new" placeholder="+ etiqueta" aria-label="Nova etiqueta">';
  };
  draw();

  el.onclick = (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    chosen.has(btn.dataset.id) ? chosen.delete(btn.dataset.id) : chosen.add(btn.dataset.id);
    btn.classList.toggle('on');
  };
  el.onkeydown = (e) => {
    const input = e.target.closest('.tag-new');
    if (e.key !== 'Enter' || !input?.value.trim()) return;
    e.preventDefault();
    chosen.add(addTag(input.value.trim()).id);
    draw();
    el.querySelector('.tag-new').focus();
  };
  return () => [...chosen];
}
