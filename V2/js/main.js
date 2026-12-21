import { state } from './state.js';
import { load } from './storage.js';
import { loadEpub } from './epub-loader.js';
import { applySettings, initReader, openReader } from './reader.js';
import { initSelection } from './selection.js';
import { initHighlights, persist as persistHighlights } from './highlights.js';
import { initNotes } from './notes.js';
import { persistTags } from './tags.js';
import { initPanel } from './panel.js';
import { initSettings } from './settings.js';
import { initExport } from './exporter.js';
import { initShortcuts } from './shortcuts.js';
import { importAnnotations } from './importer.js';
import { toast } from './ui.js';
import { $ } from './utils.js';

//#region biblioteca
function showCard({ meta, cover }) {
  $('#card-title').textContent = meta.title;
  $('#card-author').textContent = meta.author;
  $('#cover').src = cover || 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E';
  $('#drop').hidden = true;
  $('#features').hidden = true;
  $('#bookcard').hidden = false;
}

async function handleFile(file) {
  if (!file) return;
  $('#error').hidden = true;
  $('#skeleton').hidden = false;
  try {
    const loaded = await loadEpub(file);
    const { id } = loaded.meta;
    Object.assign(state, {
      book: loaded.book, buffer: loaded.buffer, meta: loaded.meta, toc: loaded.toc,
      highlights: load(`hl:${id}`, []), tags: load(`tags:${id}`, []),
    });
    if (loaded.imported && importAnnotations(loaded.imported)) {
      persistHighlights();
      persistTags();
      toast('Anotações do EPUB reconhecidas.');
    }
    showCard(loaded);
  } catch (err) {
    $('#error').textContent = err.message || 'Não foi possível abrir este arquivo.';
    $('#error').hidden = false;
  } finally {
    $('#skeleton').hidden = true;
  }
}

function startReading() {
  $('#library').hidden = true;
  $('#reader').hidden = false;
  $('#b-title').textContent = state.meta.title;
  $('#b-author').textContent = state.meta.author;
  openReader();
}

function initLibrary() {
  const drop = $('#drop');
  $('#pick').onclick = () => $('#file').click();
  $('#file').onchange = (e) => handleFile(e.target.files[0]);
  $('#start').onclick = startReading;
  $('#btn-lib').onclick = () => location.reload();
  $('#again').onclick = () => location.reload();
  drop.onkeydown = (e) => (e.key === 'Enter' || e.key === ' ') && $('#file').click();

  ['dragenter', 'dragover'].forEach((t) => addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  addEventListener('drop', (e) => handleFile(e.dataTransfer.files[0]));
}
//#endregion

Object.assign(state.settings, load('settings', {}));
applySettings();
initLibrary();
initReader();
initHighlights();
initSelection();
initNotes();
initPanel();
initSettings();
initExport();
initShortcuts();
