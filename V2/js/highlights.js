import { state, on, emit } from './state.js';
import { save } from './storage.js';
import { uid, offsetsOf, rangeFromOffsets } from './utils.js';

const drawn = new Map();
const live = new Map();

export const persist = () => save(`hl:${state.meta.id}`, state.highlights);
export const get = (id) => state.highlights.find((h) => h.id === id);

//#region desenho no leitor
function erase(id) {
  const mark = drawn.get(id);
  if (!mark) return;
  state.rendition.annotations.remove(mark.cfi, mark.type);
  drawn.delete(id);
}

function draw(h) {
  const contents = live.get(h.href);
  const range = contents && rangeFromOffsets(contents.document.body, h.start, h.end);
  if (!range) return;
  const cfi = contents.cfiFromRange(range);
  erase(h.id);
  state.rendition.annotations.add(h.type, cfi, { id: h.id }, () => emit('open-highlight', h.id), `mg-${h.type}-${h.color}`);
  drawn.set(h.id, { cfi, type: h.type });
}
//#endregion

//#region CRUD
export function create({ contents, range }, color, type = 'highlight') {
  const { start, end } = offsetsOf(range, contents.document.body);
  const href = state.book.spine.get(contents.sectionIndex).href;
  live.set(href, contents);
  const h = { id: uid(), href, start, end, text: range.toString(), color, type, note: '', tags: [], created: Date.now() };
  state.highlights.push(h);
  draw(h);
  persist();
  emit('annotations');
  return h;
}

export function update(id, patch) {
  const h = get(id);
  Object.assign(h, patch);
  draw(h);
  persist();
  emit('annotations');
}

export function remove(id) {
  erase(id);
  state.highlights = state.highlights.filter((h) => h.id !== id);
  persist();
  emit('annotations');
}

export async function jumpTo(id) {
  const h = get(id);
  await state.rendition.display(h.href);
  const mark = drawn.get(id);
  if (mark) state.rendition.display(mark.cfi);
}
//#endregion

export function initHighlights() {
  on('section', ({ href, contents }) => {
    live.set(href, contents);
    state.highlights.filter((h) => h.href === href).forEach(draw);
  });
}
