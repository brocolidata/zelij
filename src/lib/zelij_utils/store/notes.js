import { writable, get } from 'svelte/store';
import {
  createNote, updateNote, loadNotes, saveNotes, parseNotesJSON, mergeNotes, notesToJSON, notesToMarkdown
} from '../notes.js';

const storage = typeof localStorage !== 'undefined' ? localStorage : undefined;

/** All analysis notes of this browser (persisted in localStorage, exportable as JSON / Markdown). */
export const notesStore = writable(loadNotes(storage));

function commit(next) {
  notesStore.set(next);
  return saveNotes(next, storage); // { ok, droppedImages }
}

export function addNote(input) {
  const note = createNote(input);
  const result = commit([...get(notesStore), note]);
  return { note, ...result };
}

export function editNote(id, updates) {
  const result = commit(get(notesStore).map((n) => (n.id === id ? updateNote(n, updates) : n)));
  return result;
}

export function removeNote(id) {
  return commit(get(notesStore).filter((n) => n.id !== id));
}

/** Imports a JSON export. Returns { added, updated, errors }. */
export function importNotes(jsonText) {
  const { notes, errors } = parseNotesJSON(jsonText);
  const merged = mergeNotes(get(notesStore), notes);
  if (merged.added || merged.updated) commit(merged.notes);
  return { added: merged.added, updated: merged.updated, errors };
}

export const exportNotesJSON = (notes = get(notesStore)) => notesToJSON(notes);
export const exportNotesMarkdown = (notes = get(notesStore), options) => notesToMarkdown(notes, options);
