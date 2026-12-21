const XML_ENTITIES = new Set(['amp', 'lt', 'gt', 'quot', 'apos']);
const CONTENT_FILE = /\.x?html?$/i;
const decoder = document.createElement('textarea');

/* Entidades HTML nomeadas (&nbsp;, &mdash;...) não existem em XML: troca por referências numéricas. */
function numericEntity(match, name) {
  if (XML_ENTITIES.has(name)) return match;
  decoder.innerHTML = match;
  const char = decoder.value;
  return char === match ? match : [...char].map((c) => `&#${c.codePointAt(0)};`).join('');
}

async function repairEntities(zip, buffer) {
  let changed = false;
  for (const file of zip.file(CONTENT_FILE)) {
    const text = await file.async('string');
    const fixed = text.replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, numericEntity);
    if (fixed === text) continue;
    zip.file(file.name, fixed);
    changed = true;
  }
  if (!changed) return buffer;
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  return zip.generateAsync({ type: 'arraybuffer', mimeType: 'application/epub+zip', compression: 'DEFLATE' });
}

/* Lê, valida e extrai metadados, capa, sumário e anotações já gravadas (EPUB exportado). */
export async function loadEpub(file) {
  let buffer = await file.arrayBuffer();

  let zip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error('Este arquivo não parece ser um EPUB. Escolha um arquivo .epub válido.');
  }
  if (!zip.file('META-INF/container.xml')) {
    throw new Error('EPUB inválido: o arquivo container.xml não foi encontrado.');
  }

  buffer = await repairEntities(zip, buffer);
  const book = ePub(buffer);
  const [meta, nav] = await Promise.all([book.loaded.metadata, book.loaded.navigation]);
  const cover = await book.coverUrl().catch(() => null);
  const saved = zip.file('META-INF/anotacoes.json');

  return {
    book,
    buffer,
    cover,
    toc: nav.toc,
    meta: {
      id: meta.identifier || file.name,
      title: meta.title || file.name.replace(/\.epub$/i, ''),
      author: meta.creator || 'Autor desconhecido',
    },
    imported: saved ? JSON.parse(await saved.async('string')) : null,
  };
}
