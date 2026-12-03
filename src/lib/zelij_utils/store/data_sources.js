import { get } from 'svelte/store';
import { getDataSources } from '$lib/zelij_utils/zelij_config';
import { fetchTableColumns } from '$lib/zelij_utils/duckdb';
import { dataSourcesIndex } from './indexes.js';
import { addUniqueByName, removeByName, findByName, mergeByName } from './collection.js';

export function initializeDataSources() {
  const initial = getDataSources();
  if (Array.isArray(initial)) {
    dataSourcesIndex.update((current) => mergeByName(current, initial));
  } else {
    console.warn('initializeDataSources: data sources from configuration is not an array.');
  }
}

export async function createDataSource(dataSourceFile, dataSourceName, dataSourceLabel) {
  const columns = await fetchTableColumns(dataSourceName);
  const dataSource = {
    name: dataSourceName,
    label: dataSourceLabel,
    path: dataSourceFile.name,
    definition_source: 'in-memory',
    columns,
  };
  dataSourcesIndex.update((current) => {
    const next = addUniqueByName(current, dataSource);
    if (next === current) console.warn(`Data source with name "${dataSource.name}" already exists.`);
    return next;
  });
}

export function deleteDataSource(name) {
  dataSourcesIndex.update((current) => {
    const next = removeByName(current, name);
    if (next === current) console.warn(`Data Source with name "${name}" does not exist.`);
    return next;
  });
}

/** Fetches (via DuckDB) the column list of every data source that has none yet. */
export async function updateDataSourcesWithColumnTypes() {
  const current = get(dataSourcesIndex);
  const resolved = await Promise.all(
    current.map(async (dataSource) => {
      if (dataSource.columns || typeof dataSource.name !== 'string') return dataSource;
      try {
        return { ...dataSource, columns: await fetchTableColumns(dataSource.name) };
      } catch (error) {
        console.error(`Failed to fetch columns for table ${dataSource.name}:`, error);
        return { ...dataSource, columns: [] };
      }
    })
  );
  dataSourcesIndex.set(resolved);
}

/** @returns the data source, or {} if not found */
export function getDataSourceByName(name) {
  return findByName(get(dataSourcesIndex), name);
}

export function getDatasetColumns(name) {
  return getDataSourceByName(name).columns;
}
