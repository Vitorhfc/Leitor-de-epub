export const state = {
  book: null,
  rendition: null,
  buffer: null,
  meta: null,
  toc: [],
  highlights: [],
  tags: [],
  settings: { theme: 'auto', font: 'serif', size: 100, line: 1.6, margin: 24, flow: 'paginated' },
};

const handlers = {};
export const on = (event, fn) => (handlers[event] ??= []).push(fn);
export const emit = (event, data) => (handlers[event] || []).forEach((fn) => fn(data));
