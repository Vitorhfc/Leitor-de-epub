/**
 * Leitor de EPUB
 *
 * Lê arquivos .epub direto no navegador (via JSZip), renderiza cada capítulo
 * dentro de um Shadow DOM e guarda preferências e progresso no localStorage.
 *
 * Organização do arquivo:
 *   1. Constantes e estado
 *   2. Persistência
 *   3. Utilidades
 *   4. Leitura do EPUB (zip, OPF, sumário)
 *   5. Recursos do capítulo (imagens e CSS)
 *   6. Layout (páginas e rolagem)
 *   7. Animações de página
 *   8. Navegação entre páginas e capítulos
 *   9. Interface (status, sumário, painéis, biblioteca)
 *  10. Eventos e inicialização
 */
(function () {
  'use strict';

  /* ==========================================================================
     1. Constantes e estado
     ========================================================================== */

  const STORAGE_PREFIX = 'epub-reader:';

  const FONT_SIZE = { min: 80, max: 160, step: 10 };
  const SAVE_DELAY_MS = 500;
  const RESIZE_DELAY_MS = 200;
  const SWIPE_THRESHOLD_PX = 50;

  const XLINK_NS = 'http://www.w3.org/1999/xlink';
  const EPUB_OPS_NS = 'http://www.idpf.org/2007/ops';

  const THEMES = {
    paper: { bg: '#FAF6EE', fg: '#2B2620' },
    sepia: { bg: '#F0E4CC', fg: '#4B3B23' },
    night: { bg: '#1B1B1F', fg: '#D8D5CC' }
  };

  const FONT_STACKS = {
    serif: 'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
    sans: '-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
  };

  const MIME_TYPES = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
    svg: 'image/svg+xml', webp: 'image/webp', css: 'text/css',
    otf: 'font/otf', ttf: 'font/ttf', woff: 'font/woff', woff2: 'font/woff2'
  };

  const DEFAULT_SETTINGS = {
    theme: 'paper',
    fontSize: 100,
    fontFamily: 'serif',
    readMode: 'paged',
    pageEffect: 'slide'
  };

  // Preferências e biblioteca (o que vai para o localStorage)
  const state = {
    settings: { ...DEFAULT_SETTINGS },
    library: []
  };

  // Estado da leitura em andamento
  const reader = {
    book: null,
    chapter: 0,            // índice do capítulo atual na spine
    page: 0,               // página atual dentro do capítulo (modo páginas)
    totalPages: 1,
    pageStep: 0,           // largura, em px, de uma "virada" de página
    renderedMode: 'paged', // modo que está de fato na tela ('paged' | 'scroll')
    busy: false,           // true enquanto uma animação está rodando
    shadow: null,
    pager: null,           // elemento com o texto do capítulo
    scroller: null         // container rolável (só no modo rolagem)
  };

  const blobUrlCache = new Map();
  let resizeTimer = null;
  let saveTimer = null;
  let toastTimer = null;

  const $ = (id) => document.getElementById(id);


  /* ==========================================================================
     2. Persistência
     ========================================================================== */

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function saveJson(key, value, errorMessage) {
    try {
      localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    } catch (err) {
      console.error(errorMessage, err);
    }
  }

  const loadSettings = () => ({ ...DEFAULT_SETTINGS, ...loadJson('settings', {}) });
  const saveSettings = () => saveJson('settings', state.settings, 'Falha ao salvar preferências de aparência');
  const loadLibrary = () => loadJson('library', []);
  const saveLibrary = () => saveJson('library', state.library, 'Falha ao salvar progresso de leitura');


  /* ==========================================================================
     3. Utilidades
     ========================================================================== */

  /** Hash curto (djb2) usado para gerar o id de um livro. */
  function hashString(str) {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(36);
  }

  /** Converte um texto em um matiz (0–360) para colorir a lombada do livro. */
  function hueFromString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return hash % 360;
  }

  function escapeHtml(text) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return (text || '').replace(/[&<>"']/g, (char) => entities[char]);
  }

  function guessMime(path) {
    const ext = (path.split('.').pop() || '').toLowerCase();
    return MIME_TYPES[ext] || '';
  }

  const isExternalUrl = (url) => /^(data:|https?:|blob:)/i.test(url);

  /** Diretório de um caminho, com barra no final ('' se não houver). */
  function dirname(path) {
    return path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '';
  }

  /** Resolve um caminho relativo (com ./ e ../) a partir de um diretório base do zip. */
  function resolvePath(baseDir, relPath) {
    if (!relPath) return relPath;
    if (/^([a-z]+:)?\/\//i.test(relPath) || /^data:/i.test(relPath)) return relPath;

    let decoded = relPath;
    try { decoded = decodeURIComponent(relPath); } catch (err) { /* mantém o original */ }

    const withoutAnchor = decoded.split('#')[0];
    const parts = ((baseDir || '') + withoutAnchor).split('/');
    const resolved = [];

    for (const part of parts) {
      if (part === '' || part === '.') continue;
      if (part === '..') resolved.pop();
      else resolved.push(part);
    }
    return resolved.join('/');
  }

  function parseMarkup(source, preferredType) {
    let doc = new DOMParser().parseFromString(source, preferredType);
    if (doc.querySelector('parsererror')) {
      doc = new DOMParser().parseFromString(source, 'text/html');
    }
    return doc;
  }

  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function showLoading(visible) {
    $('loading-overlay').hidden = !visible;
  }


  /* ==========================================================================
     4. Leitura do EPUB
     Um .epub é um zip: container.xml aponta para o arquivo OPF, que lista os
     capítulos (spine) e o sumário (nav.xhtml no EPUB 3, toc.ncx no EPUB 2).
     ========================================================================== */

  async function readZipText(zip, path) {
    const entry = zip.file(path);
    if (!entry) throw new Error('Arquivo ausente no EPUB: ' + path);
    return entry.async('string');
  }

  async function parseEpub(file) {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());

    // container.xml -> caminho do OPF
    const containerDoc = new DOMParser().parseFromString(
      await readZipText(zip, 'META-INF/container.xml'), 'application/xml'
    );
    const rootfile = containerDoc.querySelector('rootfile');
    if (!rootfile) throw new Error('rootfile ausente');

    const opfPath = rootfile.getAttribute('full-path');
    const opfDir = dirname(opfPath);
    const opfDoc = new DOMParser().parseFromString(await readZipText(zip, opfPath), 'application/xml');

    // Metadados
    const textOf = (selector) => {
      const el = opfDoc.querySelector(selector);
      return el ? el.textContent.trim() : '';
    };
    const title = textOf('metadata > title, title') || file.name.replace(/\.epub$/i, '');
    const creator = textOf('metadata > creator, creator');
    const identifier = textOf('metadata > identifier, identifier') || `${title}|${creator}`;

    // Manifest: id -> arquivo
    const manifest = {};
    opfDoc.querySelectorAll('manifest > item').forEach((item) => {
      manifest[item.getAttribute('id')] = {
        href: resolvePath(opfDir, item.getAttribute('href')),
        properties: item.getAttribute('properties') || ''
      };
    });

    // Spine: ordem de leitura dos capítulos
    const spineItems = [];
    opfDoc.querySelectorAll('spine > itemref').forEach((ref) => {
      const item = manifest[ref.getAttribute('idref')];
      if (item) spineItems.push(item.href);
    });

    const ncxId = opfDoc.querySelector('spine')?.getAttribute('toc');
    let toc = await readNavToc(zip, manifest);
    if (!toc.length && ncxId && manifest[ncxId]) {
      toc = await readNcxToc(zip, manifest[ncxId].href);
    }

    return { zip, id: hashString(identifier), title, creator, spineItems, toc };
  }

  /** Sumário do EPUB 3 (documento de navegação). */
  async function readNavToc(zip, manifest) {
    const navItem = Object.values(manifest).find((item) => item.properties.includes('nav'));
    if (!navItem) return [];

    try {
      const navDoc = parseMarkup(await readZipText(zip, navItem.href), 'application/xhtml+xml');
      const navs = Array.from(navDoc.querySelectorAll('nav'));
      const navType = (nav) => nav.getAttributeNS(EPUB_OPS_NS, 'type') || nav.getAttribute('epub:type') || '';
      const tocNav = navs.find((nav) => navType(nav).includes('toc')) || navs[0];
      if (!tocNav) return [];

      const navDir = dirname(navItem.href);
      return Array.from(tocNav.querySelectorAll('a[href]')).map((link) => ({
        title: link.textContent.trim(),
        href: resolvePath(navDir, link.getAttribute('href'))
      }));
    } catch (err) {
      return []; // sumário inválido: o leitor segue sem ele
    }
  }

  /** Sumário do EPUB 2 (arquivo NCX). */
  async function readNcxToc(zip, ncxPath) {
    try {
      const ncxDoc = new DOMParser().parseFromString(await readZipText(zip, ncxPath), 'application/xml');
      const ncxDir = dirname(ncxPath);
      const toc = [];

      ncxDoc.querySelectorAll('navMap > navPoint').forEach((point) => {
        const label = point.querySelector('navLabel > text');
        const content = point.querySelector('content');
        if (label && content) {
          toc.push({
            title: label.textContent.trim(),
            href: resolvePath(ncxDir, content.getAttribute('src'))
          });
        }
      });
      return toc;
    } catch (err) {
      return [];
    }
  }

  /** Descobre a posição na spine de um link (ignora âncoras; cai no nome do arquivo). */
  function findChapterIndex(book, href) {
    const path = href.split('#')[0];
    let index = book.spineItems.indexOf(path);

    if (index === -1) {
      const filename = path.split('/').pop();
      index = book.spineItems.findIndex((item) => item.split('/').pop() === filename);
    }
    return index === -1 ? 0 : index;
  }


  /* ==========================================================================
     5. Recursos do capítulo (imagens e CSS)
     Imagens e fontes do zip viram blob URLs para funcionar fora do arquivo.
     ========================================================================== */

  async function getBlobUrl(zip, path, mimeType) {
    if (blobUrlCache.has(path)) return blobUrlCache.get(path);

    const entry = zip.file(path);
    if (!entry) return null;

    const raw = await entry.async('blob');
    const blob = mimeType ? new Blob([raw], { type: mimeType }) : raw;
    const url = URL.createObjectURL(blob);

    blobUrlCache.set(path, url);
    return url;
  }

  function clearBlobCache() {
    for (const url of blobUrlCache.values()) URL.revokeObjectURL(url);
    blobUrlCache.clear();
  }

  /** Troca os url(...) de um CSS por blob URLs. */
  async function inlineCssUrls(zip, cssText, baseDir) {
    const urlPattern = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;

    for (const match of [...cssText.matchAll(urlPattern)]) {
      const original = match[2];
      if (isExternalUrl(original)) continue;

      const path = resolvePath(baseDir, original);
      const url = await getBlobUrl(zip, path, guessMime(path));
      if (url) cssText = cssText.split(match[0]).join(`url("${url}")`);
    }
    return cssText;
  }

  async function inlineImages(zip, doc, chapterDir) {
    for (const img of doc.querySelectorAll('img, image')) {
      // <img src="..."> (XHTML) ou <image xlink:href="..."> (SVG)
      const hasSrc = img.hasAttribute('src');
      const hasXlink = !hasSrc && img.hasAttributeNS(XLINK_NS, 'href');
      if (!hasSrc && !hasXlink) continue;

      const source = hasXlink ? img.getAttributeNS(XLINK_NS, 'href') : img.getAttribute('src');
      if (!source || isExternalUrl(source)) continue;

      const path = resolvePath(chapterDir, source);
      const url = await getBlobUrl(zip, path, guessMime(path));
      if (!url) continue;

      if (hasXlink) img.setAttributeNS(XLINK_NS, 'href', url);
      else img.setAttribute('src', url);
    }
  }

  /** Junta os <link rel="stylesheet"> do capítulo em uma única string de CSS. */
  async function collectStylesheets(zip, doc, chapterDir) {
    let css = '';

    for (const link of doc.querySelectorAll('link[rel="stylesheet"]')) {
      const href = link.getAttribute('href');
      if (href) {
        const path = resolvePath(chapterDir, href);
        const entry = zip.file(path);
        if (entry) {
          const text = await entry.async('string');
          css += (await inlineCssUrls(zip, text, dirname(path))) + '\n';
        }
      }
      link.remove();
    }

    for (const style of doc.querySelectorAll('style')) {
      style.textContent = await inlineCssUrls(zip, style.textContent || '', chapterDir);
    }
    return css;
  }

  async function loadChapter(book, chapterHref) {
    const raw = await readZipText(book.zip, chapterHref);
    const doc = parseMarkup(raw, 'application/xhtml+xml');
    const chapterDir = dirname(chapterHref);

    await inlineImages(book.zip, doc, chapterDir);
    const css = await collectStylesheets(book.zip, doc, chapterDir);

    return { bodyHtml: doc.body ? doc.body.innerHTML : raw, css };
  }


  /* ==========================================================================
     6. Layout
     Modo páginas: o capítulo vira colunas CSS e deslizamos horizontalmente.
     Modo rolagem: texto corrido numa coluna única.
     ========================================================================== */

  const isScrollSetting = () => state.settings.readMode === 'scroll';
  const isScrollRendered = () => reader.renderedMode === 'scroll';

  function ensureShadowRoot() {
    if (!reader.shadow) {
      reader.shadow = $('book-host').attachShadow({ mode: 'open' });
    }
    return reader.shadow;
  }

  /** CSS aplicado dentro do Shadow DOM: tema, fonte e regras de paginação. */
  function buildBookCss(settings) {
    const { bg, fg } = THEMES[settings.theme] || THEMES.paper;
    const fontStack = FONT_STACKS[settings.fontFamily] || FONT_STACKS.serif;

    return `
      :host { display: block; width: 100%; height: 100%; }
      * { box-sizing: border-box; }

      .page-surface {
        position: relative; width: 100%; height: 100%;
        background: ${bg}; color: ${fg};
        font-family: ${fontStack}; font-size: ${settings.fontSize}%;
        line-height: 1.65; outline: none;
      }
      .page-surface.paged {
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; perspective: 1800px;
      }
      .page-surface.scroll {
        overflow-x: hidden; overflow-y: auto;
        scrollbar-width: thin; scrollbar-color: ${fg}55 transparent;
      }
      .page-clip { position: relative; flex: none; overflow: hidden; }
      .paged .pager { will-change: transform; }
      .scroll .pager { width: 100%; max-width: 40em; margin: 0 auto; }

      /* força as cores do tema por cima do CSS do próprio livro */
      .pager, .pager p, .pager div, .pager span, .pager li, .pager td,
      .pager h1, .pager h2, .pager h3, .pager h4, .pager blockquote {
        color: ${fg} !important;
        background-color: transparent !important;
      }
      .pager p { text-align: justify; hyphens: auto; -webkit-hyphens: auto; orphans: 2; widows: 2; }
      .pager img, .pager svg {
        max-width: 100%; max-height: var(--page-h, 90vh);
        height: auto; object-fit: contain; break-inside: avoid;
      }
      .pager h1, .pager h2, .pager h3 { break-inside: avoid; }
      .pager a { color: inherit; }
      .pager { overflow-wrap: break-word; }
      /* impede que o CSS do EPUB empurre o texto para fora da coluna */
      .pager > * { max-width: 100% !important; }

      .scroll-nav {
        display: flex; justify-content: space-between; align-items: center; gap: 12px;
        max-width: 40em; margin: 3em auto 1em; font-size: .85em;
      }
      .scroll-nav button {
        font: inherit; padding: .6em 1em; cursor: pointer;
        border: 1px solid ${fg}44; border-radius: 6px;
        background: transparent; color: ${fg};
      }
      .scroll-nav button:hover { background: ${fg}14; }
      .scroll-nav .end-mark { opacity: .55; font-style: italic; margin: 0 auto; }
    `;
  }

  function buildChapterMarkup({ bodyHtml, css }, scroll) {
    const styles = `<style>${buildBookCss(state.settings)}</style><style>${css}</style>`;

    if (!scroll) {
      return `${styles}
        <div class="page-surface paged">
          <div class="page-clip"><div class="pager" id="pager">${bodyHtml}</div></div>
        </div>`;
    }

    const isFirst = reader.chapter === 0;
    const isLast = reader.chapter >= reader.book.spineItems.length - 1;
    const nav = `
      <div class="scroll-nav">
        ${isFirst ? '<span></span>' : '<button data-nav="prev">← Capítulo anterior</button>'}
        ${isLast ? '<span class="end-mark">Fim do livro</span>' : '<button data-nav="next">Próximo capítulo →</button>'}
      </div>`;

    return `${styles}
      <div class="page-surface scroll" id="surface" tabindex="-1">
        <div class="pager" id="pager">${bodyHtml}</div>
        ${nav}
      </div>`;
  }

  const getViewportWidth = () => $('book-host').clientWidth;
  const getViewportHeight = () => $('book-host').clientHeight;

  /** Posição atual dentro do capítulo, de 0 a 1, em qualquer um dos modos. */
  function currentFraction() {
    if (isScrollRendered()) {
      if (!reader.scroller) return 0;
      const max = reader.scroller.scrollHeight - reader.scroller.clientHeight;
      return max > 0 ? Math.min(1, reader.scroller.scrollTop / max) : 0;
    }
    return reader.totalPages > 0 ? reader.page / reader.totalPages : 0;
  }

  /** Modo páginas: uma ou duas colunas de largura confortável, centralizadas. */
  function layoutPaged() {
    const outerW = getViewportWidth();
    const outerH = getViewportHeight();
    const padX = Math.max(16, Math.round(outerW * 0.05));
    const padY = Math.max(14, Math.round(outerH * 0.05));
    const availW = Math.max(120, outerW - padX * 2);
    const innerH = Math.max(120, outerH - padY * 2);

    const surface = reader.shadow.querySelector('.page-surface');
    const clip = reader.shadow.querySelector('.page-clip');
    surface.style.padding = `${padY}px ${padX}px`;

    const em = parseFloat(getComputedStyle(reader.pager).fontSize) || 16;
    const maxColW = em * 40;   // ~65 caracteres por linha
    const gap = Math.round(em * 3);
    const columns = (availW - gap) / 2 >= em * 26 ? 2 : 1;   // telas largas: duas colunas
    const colW = Math.floor(Math.min(maxColW, columns === 2 ? (availW - gap) / 2 : availW));
    const viewW = columns * colW + (columns - 1) * gap;

    clip.style.width = `${viewW}px`;
    clip.style.height = `${innerH}px`;

    const pager = reader.pager;
    pager.style.setProperty('--page-h', `${innerH}px`);
    pager.style.width = `${viewW}px`;
    pager.style.height = `${innerH}px`;
    pager.style.columnWidth = 'auto';
    pager.style.columnCount = String(columns);
    pager.style.columnGap = `${gap}px`;
    pager.style.columnFill = 'auto';

    reader.pageStep = viewW + gap;
  }

  /** Modo rolagem: texto corrido em coluna única. */
  function layoutScroll() {
    const outerW = getViewportWidth();
    const outerH = getViewportHeight();
    const padX = Math.max(16, Math.round(outerW * 0.05));
    const padY = Math.max(20, Math.round(outerH * 0.06));

    reader.shadow.querySelector('.page-surface').style.padding = `${padY}px ${padX}px`;
    reader.pager.style.setProperty('--page-h', `${Math.max(120, outerH - padY * 2)}px`);
  }

  const applyLayout = () => (isScrollRendered() ? layoutScroll() : layoutPaged());
  const countPages = () => Math.max(1, Math.ceil((reader.pager.scrollWidth - 2) / reader.pageStep));

  /** Espera as imagens carregarem (no máximo 1,5 s) antes de medir o capítulo. */
  function waitForImages(root) {
    const pending = Array.from(root.querySelectorAll('img'))
      .filter((img) => !img.complete)
      .map((img) => new Promise((resolve) => { img.onload = img.onerror = resolve; }));

    if (!pending.length) return Promise.resolve();
    return Promise.race([Promise.all(pending), new Promise((resolve) => setTimeout(resolve, 1500))]);
  }


  /* ==========================================================================
     7. Animações de página
     ========================================================================== */

  function getEffect() {
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return reducedMotion ? 'none' : (state.settings.pageEffect || 'slide');
  }

  function getAnimationTarget() {
    if (!reader.shadow) return null;
    return reader.shadow.querySelector(isScrollRendered() ? '.pager' : '.page-clip');
  }

  /** Quadros-chave de cada efeito; phase 'out' = saindo, 'in' = entrando. */
  function effectFrames(effect, dir, phase) {
    const leaving = phase === 'out';

    if (effect === 'flip') {
      const angle = dir > 0 ? -84 : 84;
      return {
        duration: 260,
        origin: dir > 0 ? 'left center' : 'right center',
        frames: leaving
          ? [{ transform: 'rotateY(0deg)', opacity: 1 }, { transform: `rotateY(${angle}deg)`, opacity: .2 }]
          : [{ transform: `rotateY(${-angle}deg)`, opacity: .2 }, { transform: 'rotateY(0deg)', opacity: 1 }]
      };
    }

    if (effect === 'slide') {
      const offset = 36 * dir;
      return {
        duration: 200,
        origin: '',
        frames: leaving
          ? [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${-offset}px)`, opacity: 0 }]
          : [{ transform: `translateX(${offset}px)`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }]
      };
    }

    // fade
    return {
      duration: leaving ? 150 : 220,
      origin: '',
      frames: leaving ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }]
    };
  }

  async function playPhase(phase, dir) {
    const el = getAnimationTarget();
    if (!el) return;

    let effect = getEffect();
    if (isScrollRendered() && effect !== 'none') effect = 'fade';   // na rolagem só vale na troca de capítulo

    const { frames, duration, origin } = effectFrames(effect, dir, phase);
    el.style.transformOrigin = origin;

    const animation = el.animate(frames, {
      duration,
      easing: phase === 'out' ? 'ease-in' : 'ease-out',
      fill: 'forwards'
    });
    if (phase === 'in') el.style.opacity = '';

    try { await animation.finished; } catch (err) { /* animação cancelada */ }

    if (phase === 'in') {
      el.getAnimations().forEach((a) => a.cancel());
      el.style.transformOrigin = '';
    }
  }

  /** Troca de página com fade/virar: a página sai, o conteúdo muda e a nova entra. */
  async function animatedPageSwap(dir, swapContent) {
    reader.busy = true;
    try {
      await playPhase('out', dir);
      swapContent();
      await playPhase('in', dir);
    } finally {
      const el = getAnimationTarget();
      if (el) {
        el.getAnimations().forEach((a) => a.cancel());
        el.style.transformOrigin = '';
        el.style.opacity = '';
      }
      reader.busy = false;
    }
  }


  /* ==========================================================================
     8. Navegação
     ========================================================================== */

  /**
   * Desenha um capítulo na tela.
   * @param {number} targetFraction  posição inicial dentro do capítulo (0 a 1)
   * @param {{animate?: boolean, dir?: number}} options  dir: 1 avança, -1 volta
   */
  async function renderChapter(book, chapterIndex, targetFraction, options = {}) {
    reader.chapter = Math.max(0, Math.min(chapterIndex, book.spineItems.length - 1));
    const dir = options.dir || 1;
    const animate = Boolean(options.animate) && !reader.busy && getEffect() !== 'none' && Boolean(getAnimationTarget());

    // Carrega o capítulo enquanto a animação de saída roda
    const chapterPromise = loadChapter(book, book.spineItems[reader.chapter]);
    chapterPromise.catch(() => {});

    if (animate) reader.busy = true;
    try {
      if (animate) await playPhase('out', dir);
      const chapter = await chapterPromise;

      const scroll = isScrollSetting();
      const root = ensureShadowRoot();
      root.innerHTML = buildChapterMarkup(chapter, scroll);

      reader.renderedMode = scroll ? 'scroll' : 'paged';
      reader.pager = root.getElementById('pager');
      reader.scroller = scroll ? root.getElementById('surface') : null;

      const view = $('view-reader');
      view.classList.toggle('mode-scroll', scroll);
      view.style.setProperty('--reader-bg', (THEMES[state.settings.theme] || THEMES.paper).bg);

      // Escondido até a animação de entrada começar
      const target = getAnimationTarget();
      if (animate && target) target.style.opacity = '0';

      root.querySelectorAll('[data-nav]').forEach((button) => {
        button.addEventListener('click', (event) => {
          event.stopPropagation();
          const step = button.dataset.nav === 'next' ? 1 : -1;
          goToChapter(reader.chapter + step, 0, step);
        });
      });

      // Mede duas vezes: antes e depois das imagens carregarem
      applyLayout();
      await waitForImages(root);
      applyLayout();

      if (scroll) setupScrollPosition(targetFraction);
      else setupPagedPosition(targetFraction);

      if (animate) await playPhase('in', dir);
    } finally {
      if (animate) reader.busy = false;
    }
  }

  function setupScrollPosition(targetFraction) {
    const scroller = reader.scroller;
    reader.totalPages = 1;
    reader.page = 0;

    const max = scroller.scrollHeight - scroller.clientHeight;
    scroller.scrollTop = (typeof targetFraction === 'number' && max > 0) ? targetFraction * max : 0;

    let ticking = false;
    scroller.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        updateStatusBar();
        savePositionSoon();
      });
    }, { passive: true });

    updateStatusBar();
    savePositionSoon();
    scroller.focus({ preventScroll: true });
  }

  function setupPagedPosition(targetFraction) {
    reader.totalPages = countPages();

    let pageIndex = 0;
    if (typeof targetFraction === 'number') {
      pageIndex = Math.min(reader.totalPages - 1, Math.round(targetFraction * reader.totalPages));
    }
    goToPage(pageIndex, false);
  }

  function goToChapter(index, fraction, dir) {
    if (!reader.book || reader.busy) return Promise.resolve();
    return renderChapter(reader.book, index, fraction, { animate: true, dir });
  }

  function goToPage(pageIndex, animate, dir) {
    const previous = reader.page;
    const target = Math.max(0, Math.min(reader.totalPages - 1, pageIndex));
    const effect = getEffect();
    const pager = reader.pager;

    const moveInstantly = () => {
      pager.style.transition = 'none';
      pager.style.transform = `translateX(-${target * reader.pageStep}px)`;
    };

    reader.page = target;

    if (animate === false || effect === 'none' || target === previous) {
      moveInstantly();
    } else if (effect === 'slide') {
      pager.style.transition = 'transform .38s cubic-bezier(.22,.61,.36,1)';
      pager.style.transform = `translateX(-${target * reader.pageStep}px)`;
    } else {
      animatedPageSwap(dir || (target > previous ? 1 : -1), moveInstantly);
    }

    updateStatusBar();
    savePositionSoon();
  }

  async function nextPage() {
    if (!reader.book || reader.busy || isScrollRendered()) return;

    if (reader.page < reader.totalPages - 1) {
      goToPage(reader.page + 1, true, 1);
    } else if (reader.chapter < reader.book.spineItems.length - 1) {
      await goToChapter(reader.chapter + 1, 0, 1);
    }
  }

  async function prevPage() {
    if (!reader.book || reader.busy || isScrollRendered()) return;

    if (reader.page > 0) {
      goToPage(reader.page - 1, true, -1);
    } else if (reader.chapter > 0) {
      await goToChapter(reader.chapter - 1, 0.999, -1);   // cai na última página do capítulo anterior
    }
  }

  /** Salva a posição de leitura (com debounce, para não gravar a cada rolagem). */
  function savePositionSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(savePosition, SAVE_DELAY_MS);
  }

  function savePosition() {
    const book = reader.book;
    if (!book) return;

    const pageFraction = currentFraction();
    const totalChapters = book.spineItems.length;

    const entry = {
      id: book.id,
      title: book.title,
      author: book.creator,
      chapterIndex: reader.chapter,
      pageFraction,
      totalChapters,
      progressPercent: Math.round(((reader.chapter + pageFraction) / totalChapters) * 100),
      lastReadAt: Date.now(),
      hue: hueFromString(book.title + book.creator)
    };

    const index = state.library.findIndex((b) => b.id === book.id);
    if (index >= 0) {
      state.library[index] = { ...state.library[index], ...entry };
    } else {
      state.library.push({ ...entry, addedAt: Date.now() });
    }
    saveLibrary();
  }


  /* ==========================================================================
     9. Interface
     ========================================================================== */

  function updateStatusBar() {
    const book = reader.book;
    if (!book) return;

    const fraction = currentFraction();
    const tocEntry = book.toc.find((item) => findChapterIndex(book, item.href) === reader.chapter);

    $('status-chapter').textContent = tocEntry
      ? tocEntry.title
      : `Capítulo ${reader.chapter + 1} de ${book.spineItems.length}`;

    $('status-page').textContent = isScrollRendered()
      ? `${Math.round(fraction * 100)}%`
      : `${reader.page + 1} / ${reader.totalPages}`;

    const percent = Math.round(((reader.chapter + fraction) / book.spineItems.length) * 100);
    $('status-progress-fill').style.width = `${percent}%`;
  }

  function renderToc(book) {
    const list = $('toc-list');

    if (!book.toc.length) {
      list.innerHTML = '<p class="toc-empty">Sumário não disponível para este livro.</p>';
      return;
    }

    list.innerHTML = book.toc
      .map((item) => `<button class="toc-item" data-href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</button>`)
      .join('');

    list.querySelectorAll('.toc-item').forEach((button) => {
      button.addEventListener('click', async () => {
        const index = findChapterIndex(reader.book, button.dataset.href);
        closeAllPanels();
        await goToChapter(index, 0, index >= reader.chapter ? 1 : -1);
      });
    });
  }

  function updateSettingsPanel() {
    const { theme, fontFamily, readMode, pageEffect, fontSize } = state.settings;
    const markActive = (selector, dataKey, value) => {
      document.querySelectorAll(selector).forEach((btn) => btn.classList.toggle('active', btn.dataset[dataKey] === value));
    };

    markActive('[data-theme]', 'theme', theme);
    markActive('[data-font]', 'font', fontFamily);
    markActive('[data-mode]', 'mode', readMode);
    markActive('[data-effect]', 'effect', pageEffect);

    $('font-size-label').textContent = `${fontSize}%`;
    $('panel-settings').classList.toggle('no-effect', readMode === 'scroll');
  }

  /** Salva as preferências e redesenha o capítulo mantendo o ponto de leitura. */
  async function applySettingsChange() {
    saveSettings();
    if (reader.book && reader.pager && !reader.busy) {
      await renderChapter(reader.book, reader.chapter, currentFraction());
    }
  }

  function openPanel(id) {
    $('backdrop').classList.add('show');
    $(id).classList.add('show');
  }

  function closeAllPanels() {
    $('backdrop').classList.remove('show');
    document.querySelectorAll('.panel').forEach((panel) => panel.classList.remove('show'));
  }

  const toggleChrome = () => $('view-reader').classList.toggle('chrome-hidden');

  function showReaderView() {
    $('view-library').hidden = true;
    $('view-reader').hidden = false;
  }

  function showLibraryView() {
    $('view-reader').hidden = true;
    $('view-reader').classList.remove('chrome-hidden');
    $('view-library').hidden = false;

    reader.book = null;
    reader.pager = null;
    reader.scroller = null;
    reader.busy = false;
    if (reader.shadow) reader.shadow.innerHTML = '';

    renderLibrary();
  }

  function renderLibrary() {
    const section = $('library-section');
    const list = $('library-list');

    section.hidden = !state.library.length;
    if (!state.library.length) return;

    const books = [...state.library].sort((a, b) => b.lastReadAt - a.lastReadAt);
    list.innerHTML = books.map((book) => `
      <div class="spine" style="--hue:${book.hue}" data-id="${book.id}" role="button" tabindex="0">
        <button class="spine-remove" data-remove="${book.id}" aria-label="Remover">×</button>
        <span class="spine-title">${escapeHtml(book.title)}</span>
        <span class="spine-author">${escapeHtml(book.author || '')}</span>
        <span class="spine-progress"><span style="width:${book.progressPercent || 0}%"></span></span>
      </div>`).join('');

    list.querySelectorAll('[data-remove]').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        state.library = state.library.filter((book) => book.id !== button.dataset.remove);
        saveLibrary();
        renderLibrary();
      });
    });

    // O navegador não guarda o arquivo, então pedimos para o usuário selecioná-lo de novo
    list.querySelectorAll('.spine').forEach((spine) => {
      const askForFile = () => {
        toast('Selecione o arquivo desse livro para continuar de onde parou.');
        $('file-input').click();
      };
      spine.addEventListener('click', askForFile);
      spine.addEventListener('keydown', (event) => {
        if (event.target !== spine) return;   // ignora Enter/Espaço vindos do botão de remover
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          askForFile();
        }
      });
    });
  }

  async function openFile(file) {
    if (!file) return;

    if (!/\.epub$/i.test(file.name) && file.type !== 'application/epub+zip') {
      toast('Selecione um arquivo .epub válido.');
      return;
    }

    showLoading(true);
    clearBlobCache();

    try {
      const book = await parseEpub(file);
      if (!book.spineItems.length) throw new Error('spine vazio');

      reader.book = book;
      showReaderView();
      $('reader-title').textContent = book.title;
      renderToc(book);

      const saved = state.library.find((entry) => entry.id === book.id);
      if (saved) {
        await renderChapter(book, saved.chapterIndex, saved.pageFraction);
        toast(`Retomando "${book.title}" de onde você parou.`);
      } else {
        await renderChapter(book, 0, 0);
      }
    } catch (err) {
      console.error(err);
      toast('Não foi possível abrir esse EPUB. Verifique se o arquivo não está corrompido ou protegido por DRM.');
    } finally {
      showLoading(false);
    }
  }


  /* ==========================================================================
     10. Eventos e inicialização
     ========================================================================== */

  function bindLibraryEvents() {
    const dropzone = $('dropzone');
    const fileInput = $('file-input');

    ['dragenter', 'dragover'].forEach((type) => {
      dropzone.addEventListener(type, (event) => {
        event.preventDefault();
        dropzone.classList.add('drag');
      });
    });
    ['dragleave', 'drop'].forEach((type) => {
      dropzone.addEventListener(type, (event) => {
        event.preventDefault();
        dropzone.classList.remove('drag');
      });
    });

    dropzone.addEventListener('drop', (event) => openFile(event.dataTransfer.files[0]));
    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        fileInput.click();
      }
    });

    fileInput.addEventListener('change', (event) => {
      openFile(event.target.files[0]);
      event.target.value = '';
    });
  }

  /**
   * Liga um grupo de botões [data-<dataKey>] a uma preferência.
   * Se o botão não for o valor atual, aplica a mudança (e redesenha, se pedido).
   */
  function bindSetting(dataKey, settingKey, { rerender = true } = {}) {
    document.querySelectorAll(`[data-${dataKey}]`).forEach((button) => {
      button.addEventListener('click', async () => {
        if (state.settings[settingKey] === button.dataset[dataKey]) return;

        state.settings[settingKey] = button.dataset[dataKey];
        updateSettingsPanel();
        if (rerender) await applySettingsChange();
        else saveSettings();
      });
    });
  }

  function bindFontSizeButtons() {
    const changeSize = async (delta) => {
      const { min, max } = FONT_SIZE;
      state.settings.fontSize = Math.max(min, Math.min(max, state.settings.fontSize + delta));
      updateSettingsPanel();
      await applySettingsChange();
    };

    $('font-inc').addEventListener('click', () => changeSize(FONT_SIZE.step));
    $('font-dec').addEventListener('click', () => changeSize(-FONT_SIZE.step));
  }

  function bindReaderEvents() {
    $('back-to-library').addEventListener('click', showLibraryView);
    $('open-settings').addEventListener('click', () => openPanel('panel-settings'));
    $('open-toc').addEventListener('click', () => openPanel('panel-toc'));
    $('backdrop').addEventListener('click', closeAllPanels);

    bindSetting('theme', 'theme');
    bindSetting('font', 'fontFamily');
    bindSetting('mode', 'readMode');
    bindSetting('effect', 'pageEffect', { rerender: false });
    bindFontSizeButtons();

    bindPageInteractions();
    bindKeyboard();
    bindResize();
  }

  /** Cliques, toques e gestos sobre o texto do livro. */
  function bindPageInteractions() {
    const host = $('book-host');

    host.addEventListener('click', (event) => {
      // O texto está dentro de um Shadow DOM, então procuramos o link pelo caminho do evento
      const link = event.composedPath().find((el) => el.tagName === 'A');
      if (link && link.getAttribute('href')) {
        event.preventDefault();
        followLink(link.getAttribute('href'));
        return;
      }

      if (isScrollRendered()) {
        toggleChrome();
        return;
      }

      // Páginas: laterais viram a página, centro mostra/esconde as barras
      const rect = host.getBoundingClientRect();
      const relativeX = (event.clientX - rect.left) / rect.width;
      if (relativeX < 0.3) prevPage();
      else if (relativeX > 0.7) nextPage();
      else toggleChrome();
    });

    let touchStartX = null;
    host.addEventListener('touchstart', (event) => {
      touchStartX = event.touches[0].clientX;
    }, { passive: true });

    host.addEventListener('touchend', (event) => {
      if (touchStartX === null) return;

      const deltaX = event.changedTouches[0].clientX - touchStartX;
      if (!isScrollRendered() && Math.abs(deltaX) > SWIPE_THRESHOLD_PX) {
        if (deltaX < 0) nextPage();
        else prevPage();
      }
      touchStartX = null;
    }, { passive: true });
  }

  function followLink(href) {
    if (/^https?:/i.test(href)) {
      toast('Links externos não são abertos no leitor.');
      return;
    }

    const chapterDir = dirname(reader.book.spineItems[reader.chapter]);
    const index = findChapterIndex(reader.book, resolvePath(chapterDir, href));
    goToChapter(index, 0, index >= reader.chapter ? 1 : -1);
  }

  function bindKeyboard() {
    document.addEventListener('keydown', (event) => {
      if ($('view-reader').hidden) return;

      if (event.key === 'Escape') {
        closeAllPanels();
        return;
      }
      if (isScrollRendered()) return;   // na rolagem, as setas rolam o texto normalmente

      if (event.key === 'ArrowRight') nextPage();
      else if (event.key === 'ArrowLeft') prevPage();
    });
  }

  /** Ao redimensionar, refaz o layout e tenta manter o ponto de leitura. */
  function bindResize() {
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!reader.book || !reader.pager) return;

        const fraction = currentFraction();
        applyLayout();

        if (isScrollRendered()) {
          const max = reader.scroller.scrollHeight - reader.scroller.clientHeight;
          if (max > 0) reader.scroller.scrollTop = fraction * max;
          updateStatusBar();
        } else {
          reader.totalPages = countPages();
          goToPage(Math.min(reader.totalPages - 1, Math.round(fraction * reader.totalPages)), false);
        }
      }, RESIZE_DELAY_MS);
    });
  }

  function init() {
    state.settings = loadSettings();
    state.library = loadLibrary();

    updateSettingsPanel();
    renderLibrary();
    bindLibraryEvents();
    bindReaderEvents();
  }

  init();
})();
