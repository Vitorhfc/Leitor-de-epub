import { state, emit, on } from './state.js';
import { load, save } from './storage.js';
import { $, debounce } from './utils.js';

const FONTS = {
  serif: "Literata, Georgia, serif",
  sans: "Inter, system-ui, sans-serif",
  dys: "'Atkinson Hyperlegible', Verdana, sans-serif",
};
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Inter:wght@400;500;600&family=Literata:opsz,wght@7..72,400;7..72,600&display=swap';
let currentFlow = null;
let currentMargin = null;
let lastCfi = null;

export const next = () => state.rendition?.next();
export const prev = () => state.rendition?.prev();
export const goTo = (target) => state.rendition.display(target);

//#region configurações visuais
function applyRendition() {
  const { settings: s, rendition: r } = state;
  const root = document.documentElement;
  r.themes.override('color', getComputedStyle(root).getPropertyValue('--ink').trim(), true);
  r.themes.override('font-family', FONTS[s.font], true);
  r.themes.override('font-size', `${s.size}%`, true);
  r.themes.override('line-height', String(s.line), true);

  const flow = s.flow === 'paginated' ? 'paginated' : 'scrolled-doc';
  if (flow !== currentFlow) {
    currentFlow = flow;
    r.flow(flow);
  }
  if (s.margin !== currentMargin) {
    currentMargin = s.margin;
    r.resize();
  }
}

const applyRenditionSoon = debounce(applyRendition, 180);

export function applySettings(immediate = false) {
  const { settings: s, rendition: r } = state;
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  root.style.setProperty('--margin', `${s.margin}px`);
  if (r) immediate ? applyRendition() : applyRenditionSoon();
}
//#endregion

export function initReader() {
  $('#prev').onclick = prev;
  $('#next').onclick = next;
  $('#progress').onchange = (e) => {
    const cfi = state.book.locations.cfiFromPercentage(e.target.value / 1000);
    if (cfi) goTo(cfi);
  };
  on('progress', (p) => ($('#progress').value = Math.round(p * 1000)));
}

export function openReader() {
  const { book, meta } = state;
  const flow = state.settings.flow === 'paginated' ? 'paginated' : 'scrolled-doc';
  const rendition = book.renderTo('viewer', { width: '100%', height: '100%', flow, spread: 'none' });
  state.rendition = rendition;

  rendition.hooks.content.register((contents) => {
    contents.addStylesheetCss('mark.mg-hl{background:none!important}', 'mg-neutral');
    contents.addStylesheet(FONT_CSS);
  });
  rendition.on('rendered', (section, view) => emit('section', { href: section.href, contents: view.contents }));
  rendition.on('relocated', (loc) => {
    lastCfi = loc.start.cfi;
    save(`pos:${meta.id}`, lastCfi);
    emit('progress', book.locations.length() ? book.locations.percentageFromCfi(lastCfi) : 0);
  });

  /* repagina quando a área de leitura muda de tamanho (painel lateral, rotação da tela) */
  new ResizeObserver(debounce(() => state.rendition?.resize(), 150)).observe($('#viewer'));

  currentFlow = flow;
  currentMargin = state.settings.margin;
  applySettings(true);
  rendition.display(load(`pos:${meta.id}`, undefined));
  prepareLocations();
  emit('book-ready');
}

/* Calcula o mapa de páginas fora do caminho crítico e reaproveita o cache salvo. */
async function prepareLocations() {
  const { book, meta } = state;
  await book.ready;
  const cached = load(`loc:${meta.id}`, null);
  if (cached) book.locations.load(cached);
  else {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await book.locations.generate(1600);
    save(`loc:${meta.id}`, book.locations.save());
  }
  if (lastCfi) emit('progress', book.locations.percentageFromCfi(lastCfi));
}
