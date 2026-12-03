// Analysis notes: model, persistence helpers, import/export. Pure (storage is injected) so it is easy to test.
import { decodeFilters } from './filters.js';

export const NOTE_KINDS = [
  { value: 'observation', label: 'Observation', color: '#2f66e0', icon: '👁' },
  { value: 'question', label: 'Question', color: '#f59e0b', icon: '❓' },
  { value: 'hypothesis', label: 'Hypothesis', color: '#8b5cf6', icon: '💡' },
  { value: 'decision', label: 'Decision', color: '#34a851', icon: '✅' }
];
export const NOTE_STATUSES = ['open', 'resolved'];
export const NOTES_STORAGE_KEY = 'zelij_notes';
export const NOTES_FORMAT_VERSION = 1;

const kindOf = (value) => NOTE_KINDS.find((k) => k.value === value) ?? NOTE_KINDS[0];
export const getKind = kindOf;

const randomId = () => 'n_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** "#Sales, q4 sales" -> ['sales', 'q4 sales'] */
export function parseTags(input) {
  const raw = Array.isArray(input) ? input : String(input ?? '').split(',');
  return [...new Set(raw.map((t) => String(t).trim().replace(/^#+/, '').toLowerCase()).filter(Boolean))];
}

/**
 * Creates a note. `filters` is the dashboard's encoded filter string (the `?f=` value), `point` an optional
 * data point { column, value, seriesIndex, seriesName, metricValue }, `image` an optional data URL.
 */
export function createNote(input, { now = Date.now, id = randomId } = {}) {
  const ts = now();
  return {
    id: id(),
    createdAt: ts,
    updatedAt: ts,
    dashboard: input.dashboard,
    dataApp: input.dataApp || '',
    tileID: input.tileID || '',
    tileTitle: input.tileTitle || '',
    kind: kindOf(input.kind).value,
    status: NOTE_STATUSES.includes(input.status) ? input.status : 'open',
    text: String(input.text ?? '').trim(),
    tags: parseTags(input.tags),
    filters: input.filters || '',
    point: input.point || null,
    image: input.image || ''
  };
}

export function updateNote(note, updates, { now = Date.now } = {}) {
  const next = { ...note, ...updates, updatedAt: now() };
  next.kind = kindOf(next.kind).value;
  if ('tags' in updates) next.tags = parseTags(updates.tags);
  if ('text' in updates) next.text = String(updates.text ?? '').trim();
  return next;
}

/** Newest first. */
export const sortNotes = (notes) => [...notes].sort((a, b) => b.createdAt - a.createdAt);

export function filterNotes(notes, { dashboard, tileID, kind, status, query, tag } = {}) {
  const q = (query ?? '').trim().toLowerCase();
  return notes.filter(
    (n) =>
      (!dashboard || n.dashboard === dashboard) &&
      (!tileID || n.tileID === tileID) &&
      (!kind || n.kind === kind) &&
      (!status || n.status === status) &&
      (!tag || n.tags.includes(tag)) &&
      (!q || n.text.toLowerCase().includes(q) || n.tags.some((t) => t.includes(q)) || (n.tileTitle ?? '').toLowerCase().includes(q))
  );
}

/** Link that reopens the view the note was taken in (same filters, highlighted note). */
export function noteViewUrl(note, base = '') {
  const path = note.dataApp
    ? `${base}/data_app/${note.dataApp}/dashboard/${note.dashboard}`
    : `${base}/dashboard/${note.dashboard}`;
  const params = new URLSearchParams();
  if (note.filters) params.set('f', note.filters);
  params.set('note', note.id);
  return `${path}?${params.toString()}`;
}

/** Human-readable context, e.g. ["Segment = Consumer", "Region = West (selected point)"] */
export function describeContext(note) {
  const parts = decodeFilters(note.filters).map((f) => `${f.column} = ${f.value}`);
  if (note.point?.column !== undefined) parts.push(`${note.point.column} = ${note.point.value} (selected point)`);
  return parts;
}

// ---- persistence -----------------------------------------------------------------------------

export function loadNotes(storage) {
  try {
    const raw = storage?.getItem(NOTES_STORAGE_KEY);
    if (!raw) return [];
    return parseNotesJSON(raw).notes;
  } catch {
    return [];
  }
}

/**
 * Saves notes. When the browser quota is exceeded, chart images are dropped oldest-first until it fits.
 * Returns { ok, droppedImages }.
 */
export function saveNotes(notes, storage) {
  if (!storage) return { ok: false, droppedImages: 0 };
  let current = notes;
  let dropped = 0;
  const withImages = sortNotes(notes).filter((n) => n.image).reverse(); // oldest first
  for (let i = 0; i <= withImages.length; i++) {
    try {
      storage.setItem(NOTES_STORAGE_KEY, serialize(current));
      return { ok: true, droppedImages: dropped };
    } catch {
      const victim = withImages[i];
      if (!victim) break;
      current = current.map((n) => (n.id === victim.id ? { ...n, image: '' } : n));
      dropped++;
    }
  }
  return { ok: false, droppedImages: dropped };
}

const serialize = (notes) => JSON.stringify({ app: 'zelij', version: NOTES_FORMAT_VERSION, notes });

// ---- import / export -------------------------------------------------------------------------

export function notesToJSON(notes, { now = Date.now } = {}) {
  return JSON.stringify({ app: 'zelij', version: NOTES_FORMAT_VERSION, exportedAt: new Date(now()).toISOString(), notes }, null, 2);
}

/** Parses an export (or the stored format). Invalid entries are skipped and reported. */
export function parseNotesJSON(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { notes: [], errors: ['Not valid JSON'] };
  }
  const list = Array.isArray(data) ? data : data?.notes;
  if (!Array.isArray(list)) return { notes: [], errors: ['No "notes" list found'] };
  const notes = [];
  const errors = [];
  list.forEach((n, i) => {
    if (!n || typeof n.id !== 'string' || typeof n.text !== 'string' || typeof n.dashboard !== 'string') {
      errors.push(`Note #${i + 1}: needs id, text and dashboard`);
      return;
    }
    notes.push({
      id: n.id,
      createdAt: Number(n.createdAt) || Date.now(),
      updatedAt: Number(n.updatedAt) || Number(n.createdAt) || Date.now(),
      dashboard: n.dashboard,
      dataApp: n.dataApp || '',
      tileID: n.tileID || '',
      tileTitle: n.tileTitle || '',
      kind: kindOf(n.kind).value,
      status: NOTE_STATUSES.includes(n.status) ? n.status : 'open',
      text: n.text,
      tags: parseTags(n.tags),
      filters: typeof n.filters === 'string' ? n.filters : '',
      point: n.point && typeof n.point === 'object' ? n.point : null,
      image: typeof n.image === 'string' && n.image.startsWith('data:image/') ? n.image : ''
    });
  });
  return { notes, errors };
}

/** Merges imported notes into existing ones by id (the most recently updated wins). */
export function mergeNotes(existing, incoming) {
  const byId = new Map(existing.map((n) => [n.id, n]));
  let added = 0;
  let updated = 0;
  for (const note of incoming) {
    const current = byId.get(note.id);
    if (!current) {
      byId.set(note.id, note);
      added++;
    } else if (note.updatedAt > current.updatedAt) {
      byId.set(note.id, note);
      updated++;
    }
  }
  return { notes: [...byId.values()], added, updated };
}

const firstLine = (text) => (text.split('\n').find((l) => l.trim()) ?? '').replace(/[#*`>]/g, '').trim().slice(0, 80);

/** Markdown report of notes (newest first), with context, chart image and a link back to the view. */
export function notesToMarkdown(notes, { base = '', origin = '', title = 'Analysis notes', now = Date.now } = {}) {
  const out = [`# ${title}`, '', `_Exported ${new Date(now()).toISOString().slice(0, 10)} · ${notes.length} note(s)_`, ''];
  for (const note of sortNotes(notes)) {
    const kind = kindOf(note.kind);
    out.push(`## ${kind.icon} ${firstLine(note.text) || kind.label}`);
    out.push(
      `*${kind.label} · ${note.status} · ${note.dashboard}${note.tileTitle ? ' › ' + note.tileTitle : ''} · ${new Date(note.createdAt).toISOString().slice(0, 10)}*`
    );
    if (note.tags.length) out.push('', note.tags.map((t) => `#${t.replace(/\s+/g, '-')}`).join(' '));
    out.push('', note.text);
    const context = describeContext(note);
    if (context.length) out.push('', `> **Context:** ${context.join(' · ')}`);
    if (note.image) out.push('', `![${note.tileTitle || 'chart'}](${note.image})`);
    out.push('', `[Open this view](${origin}${noteViewUrl(note, base)})`, '');
  }
  return out.join('\n');
}
