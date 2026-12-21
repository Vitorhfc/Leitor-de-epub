import { state } from './state.js';

/* Mescla no estado as anotações gravadas em META-INF/anotacoes.json (por id). */
export function importAnnotations(data) {
  if (data?.app !== 'marginalia' || !Array.isArray(data.highlights)) return false;
  const known = new Set(state.highlights.map((h) => h.id));
  data.highlights.filter((h) => !known.has(h.id)).forEach((h) => state.highlights.push(h));
  const knownTags = new Set(state.tags.map((t) => t.id));
  (data.tags || []).filter((t) => !knownTags.has(t.id)).forEach((t) => state.tags.push(t));
  return true;
}
