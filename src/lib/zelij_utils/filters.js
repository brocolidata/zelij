// Pure helpers for dashboard cross-filters.
// A filter looks like { tileID, datasetName, column, columnType, value, dispatchEvent }.

export function isSameFilter(a, b) {
  return (
    a.tileID === b.tileID &&
    a.datasetName === b.datasetName &&
    a.column === b.column &&
    a.value === b.value
  );
}

/** Adds the filter, or removes it if an identical one is already present (click-again-to-deselect). */
export function toggleFilter(filters, filter) {
  return filters.some((f) => isSameFilter(f, filter))
    ? filters.filter((f) => !isSameFilter(f, filter))
    : [...filters, filter];
}

export function removeFilter(filters, filter) {
  return filters.filter((f) => !isSameFilter(f, filter));
}

/** Filters that should apply to a tile: same dataset, set by another tile. */
export function filtersForTile(filters, datasetName, tileID) {
  return filters.filter((f) => f.datasetName === datasetName && f.tileID !== tileID);
}

/** Groups filters by dataset + column for display. */
export function groupFilters(filters) {
  const groups = new Map();
  for (const filter of filters ?? []) {
    const key = `${filter.datasetName}::${filter.column}`;
    if (!groups.has(key)) {
      groups.set(key, { key, column: filter.column, datasetName: filter.datasetName, individualFilters: [] });
    }
    groups.get(key).individualFilters.push(filter);
  }
  return Array.from(groups.values());
}

// --- URL (de)serialisation, so a filtered dashboard can be shared ------------------------------

const toBase64Url = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (str) => {
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

/** Compact URL-safe string for a filter list ('' when empty). Only identity fields are kept. */
export function encodeFilters(filters) {
  if (!filters?.length) return '';
  const compact = filters.map((f) => ({
    t: f.tileID,
    d: f.datasetName,
    c: f.column,
    k: f.columnType,
    v: f.value,
    s: f.dispatchEvent?.seriesIndex
  }));
  return toBase64Url(JSON.stringify(compact));
}

/** Inverse of encodeFilters. Returns [] for missing or corrupted input. */
export function decodeFilters(encoded) {
  if (!encoded) return [];
  try {
    const parsed = JSON.parse(fromBase64Url(encoded));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((f) => f && f.c !== undefined && f.d !== undefined)
      .map((f) => ({
        tileID: f.t,
        datasetName: f.d,
        column: f.c,
        columnType: f.k,
        value: f.v,
        dispatchEvent: { seriesIndex: f.s ?? 0 }
      }));
  } catch {
    return [];
  }
}
