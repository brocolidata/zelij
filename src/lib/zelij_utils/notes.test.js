import { describe, it, expect } from 'vitest';
import {
  createNote, updateNote, parseTags, filterNotes, sortNotes, noteViewUrl, describeContext,
  loadNotes, saveNotes, notesToJSON, parseNotesJSON, mergeNotes, notesToMarkdown, NOTES_STORAGE_KEY
} from './notes.js';
import { encodeFilters } from './filters.js';

let n = 0;
const make = (over = {}, ts = 1_700_000_000_000) =>
  createNote({ dashboard: 'Sales', kind: 'observation', text: 'Peak in Feb', ...over }, { now: () => ts + n, id: () => `id${++n}` });

describe('createNote / updateNote', () => {
  it('fills defaults and normalises input', () => {
    const note = make({ kind: 'bogus', tags: '#Sales, sales, Q4 ', text: '  hi  ' });
    expect(note).toMatchObject({ kind: 'observation', status: 'open', text: 'hi', tags: ['sales', 'q4'], point: null, image: '' });
    expect(note.id).toMatch(/^id/);
  });
  it('updates immutably and bumps updatedAt', () => {
    const note = make();
    const next = updateNote(note, { status: 'resolved', tags: 'a,b' }, { now: () => note.updatedAt + 1000 });
    expect(next.status).toBe('resolved');
    expect(next.tags).toEqual(['a', 'b']);
    expect(next.updatedAt).toBe(note.updatedAt + 1000);
    expect(note.status).toBe('open');
  });
});

describe('parseTags', () => {
  it('handles strings and arrays', () => {
    expect(parseTags('a, #b ,,A')).toEqual(['a', 'b']);
    expect(parseTags(['X', 'x'])).toEqual(['x']);
    expect(parseTags(undefined)).toEqual([]);
  });
});

describe('filterNotes / sortNotes', () => {
  const a = make({ dashboard: 'A', kind: 'question', text: 'Why drop?', tags: 'churn' }, 1000);
  const b = make({ dashboard: 'B', text: 'Looks fine', tileID: 't1' }, 2000);
  const c = { ...make({ dashboard: 'A', text: 'Closed one' }, 3000), status: 'resolved' };
  it('filters by every field', () => {
    const all = [a, b, c];
    expect(filterNotes(all, { dashboard: 'A' })).toHaveLength(2);
    expect(filterNotes(all, { kind: 'question' })).toEqual([a]);
    expect(filterNotes(all, { status: 'resolved' })).toEqual([c]);
    expect(filterNotes(all, { tileID: 't1' })).toEqual([b]);
    expect(filterNotes(all, { query: 'DROP' })).toEqual([a]);
    expect(filterNotes(all, { query: 'churn' })).toEqual([a]);
    expect(filterNotes(all, { tag: 'churn' })).toEqual([a]);
  });
  it('sorts newest first', () => {
    expect(sortNotes([a, b, c]).map((x) => x.id)).toEqual([c.id, b.id, a.id]);
  });
});

describe('view url and context', () => {
  const filters = encodeFilters([{ tileID: 't', datasetName: 'ds', column: 'Segment', value: 'Consumer' }]);
  it('links to the dashboard with filters and note id', () => {
    const note = make({ filters });
    const url = noteViewUrl(note, '/base');
    expect(url.startsWith('/base/dashboard/Sales?f=')).toBe(true);
    expect(url).toContain(`note=${note.id}`);
  });
  it('uses the data app path when set', () => {
    expect(noteViewUrl(make({ dataApp: 'App' }))).toMatch(/^\/data_app\/App\/dashboard\/Sales\?note=/);
  });
  it('describes filters and the selected point', () => {
    const note = make({ filters, point: { column: 'Region', value: 'West' } });
    expect(describeContext(note)).toEqual(['Segment = Consumer', 'Region = West (selected point)']);
  });
});

describe('persistence', () => {
  const memory = (limit = Infinity) => {
    const store = {};
    return {
      store,
      getItem: (k) => store[k] ?? null,
      setItem: (k, v) => { if (v.length > limit) throw new Error('QuotaExceededError'); store[k] = v; }
    };
  };
  it('round-trips through storage', () => {
    const s = memory();
    const notes = [make({ image: 'data:image/jpeg;base64,AAA' })];
    expect(saveNotes(notes, s)).toEqual({ ok: true, droppedImages: 0 });
    expect(loadNotes(s)).toEqual(notes);
  });
  it('returns [] for missing or corrupted data', () => {
    expect(loadNotes(memory())).toEqual([]);
    const s = memory(); s.store[NOTES_STORAGE_KEY] = '{oops';
    expect(loadNotes(s)).toEqual([]);
    expect(loadNotes(undefined)).toEqual([]);
  });
  it('drops images oldest-first when the quota is exceeded', () => {
    const big = 'data:image/jpeg;base64,' + 'A'.repeat(500);
    const old = make({ image: big, text: 'old' }, 1000);
    const recent = make({ image: big, text: 'recent' }, 9000);
    const s = memory(1000);
    const result = saveNotes([old, recent], s);
    expect(result).toEqual({ ok: true, droppedImages: 1 });
    const saved = loadNotes(s);
    expect(saved.find((x) => x.text === 'old').image).toBe('');
    expect(saved.find((x) => x.text === 'recent').image).toBe(big);
  });
  it('fails cleanly when even stripped notes do not fit', () => {
    expect(saveNotes([make()], memory(5)).ok).toBe(false);
  });
});

describe('import / export', () => {
  it('round-trips JSON', () => {
    const notes = [make({ tags: 'x', image: 'data:image/png;base64,AAA' })];
    expect(parseNotesJSON(notesToJSON(notes))).toEqual({ notes, errors: [] });
  });
  it('rejects invalid input and skips bad notes', () => {
    expect(parseNotesJSON('nope').errors).toEqual(['Not valid JSON']);
    expect(parseNotesJSON('{"x":1}').errors[0]).toMatch(/notes/);
    const res = parseNotesJSON(JSON.stringify({ notes: [{ id: 'a', text: 'ok', dashboard: 'D' }, { id: 'b' }] }));
    expect(res.notes).toHaveLength(1);
    expect(res.errors).toHaveLength(1);
  });
  it('drops non-image data URLs (no arbitrary content in image)', () => {
    const res = parseNotesJSON(JSON.stringify([{ id: 'a', text: 't', dashboard: 'D', image: 'javascript:alert(1)' }]));
    expect(res.notes[0].image).toBe('');
  });
  it('merges by id, newest wins', () => {
    const a = make({ text: 'a' }, 1000);
    const aNewer = { ...a, text: 'a2', updatedAt: a.updatedAt + 5 };
    const b = make({ text: 'b' }, 2000);
    const merged = mergeNotes([a], [aNewer, b, { ...a, updatedAt: a.updatedAt - 5, text: 'older' }]);
    expect(merged).toMatchObject({ added: 1, updated: 1 });
    expect(merged.notes.find((x) => x.id === a.id).text).toBe('a2');
  });
});

describe('notesToMarkdown', () => {
  it('includes context, tags, image and a link back', () => {
    const filters = encodeFilters([{ tileID: 't', datasetName: 'ds', column: 'Segment', value: 'Consumer' }]);
    const note = make({ text: 'Consumer drives Feb peak\nmore detail', tags: 'feb', tileTitle: 'Orders', filters, image: 'data:image/jpeg;base64,AAA' });
    const md = notesToMarkdown([note], { origin: 'https://x.test', now: () => 0 });
    expect(md).toContain('# Analysis notes');
    expect(md).toContain('## 👁 Consumer drives Feb peak');
    expect(md).toContain('Sales › Orders');
    expect(md).toContain('#feb');
    expect(md).toContain('> **Context:** Segment = Consumer');
    expect(md).toContain('![Orders](data:image/jpeg;base64,AAA)');
    expect(md).toContain('[Open this view](https://x.test/dashboard/Sales?f=');
  });
});
