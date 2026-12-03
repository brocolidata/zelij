import { get } from 'svelte/store';
import { createSourceLoader } from './source_loader.js';
import { createTable, fetchTableColumns } from './duckdb';
import { dataSourcesIndex } from './store/indexes.js';
import { setSourceStatus } from './store/source_status.js';
import { findByName } from './store/collection.js';

export const UPLOAD_LOST_MESSAGE =
  'This uploaded file is only available in the session that uploaded it. Upload it again to use it.';

async function loadSource(name) {
  const source = findByName(get(dataSourcesIndex), name);
  if (!source.name) throw new Error(`Unknown data source "${name}"`);
  // uploaded files live only in this browser session's DuckDB; after a reload they're gone
  if (source.definition_source === 'in-memory') throw new Error(UPLOAD_LOST_MESSAGE);

  try {
    await createTable(source);
  } catch (error) {
    // keep the technical detail in the console, show something readable in the UI
    console.error(`Could not load data source "${name}":`, error);
    throw new Error(
      `Could not load "${source.label ?? name}" (${source.path}). Check your connection and try again.`
    );
  }
  if (!source.columns) {
    const columns = await fetchTableColumns(name);
    dataSourcesIndex.update((list) => list.map((s) => (s.name === name ? { ...s, columns } : s)));
  }
}

const loader = createSourceLoader({ load: loadSource, onStatus: setSourceStatus });

export const ensureSource = loader.ensure;
export const retrySource = loader.retry;
export const markSourceReady = loader.markReady;

/** Loads the named sources in parallel; names that aren't data sources (CTEs, aliases) are ignored. */
export function ensureSources(names) {
  const known = new Set(get(dataSourcesIndex).map((s) => s.name));
  return loader.ensureMany(names.filter((n) => known.has(n)));
}
