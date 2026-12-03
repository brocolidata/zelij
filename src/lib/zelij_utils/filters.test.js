import { describe, it, expect } from 'vitest';
import { isSameFilter, toggleFilter, removeFilter, filtersForTile, groupFilters, encodeFilters, decodeFilters } from './filters.js';

const f = (over = {}) => ({ tileID: 't1', datasetName: 'ds', column: 'Region', value: 'West', ...over });

describe('filters', () => {
  it('isSameFilter distinguishes tile and dataset (not just column/value)', () => {
    expect(isSameFilter(f(), f())).toBe(true);
    expect(isSameFilter(f(), f({ tileID: 't2' }))).toBe(false);
    expect(isSameFilter(f(), f({ datasetName: 'other' }))).toBe(false);
    expect(isSameFilter(f(), f({ value: 'East' }))).toBe(false);
  });
  it('toggleFilter adds then removes', () => {
    const added = toggleFilter([], f());
    expect(added).toHaveLength(1);
    expect(toggleFilter(added, f())).toEqual([]);
  });
  it('removeFilter only removes the exact filter', () => {
    const list = [f(), f({ tileID: 't2' })];
    expect(removeFilter(list, f())).toEqual([f({ tileID: 't2' })]);
  });
  it('filtersForTile keeps same-dataset filters from other tiles', () => {
    const list = [f(), f({ tileID: 't2' }), f({ tileID: 't3', datasetName: 'x' })];
    expect(filtersForTile(list, 'ds', 't1')).toEqual([f({ tileID: 't2' })]);
  });
  it('groupFilters groups by dataset and column', () => {
    const groups = groupFilters([f(), f({ value: 'East' }), f({ datasetName: 'other' }), f({ column: 'Seg' })]);
    expect(groups).toHaveLength(3);
    expect(groups[0].individualFilters).toHaveLength(2);
    expect(groupFilters(undefined)).toEqual([]);
  });
});

describe('filters in the URL', () => {
  it('round-trips filters, including unicode and numbers', () => {
    const list = [
      f({ columnType: 'VARCHAR', value: 'Café Ünïcode', dispatchEvent: { seriesIndex: 2, dataIndex: 5 } }),
      f({ column: 'Day', columnType: 'TIMESTAMP_NS', value: 1297728000000 })
    ];
    const decoded = decodeFilters(encodeFilters(list));
    expect(decoded).toHaveLength(2);
    expect(decoded[0]).toMatchObject({ tileID: 't1', datasetName: 'ds', column: 'Region', value: 'Café Ünïcode', columnType: 'VARCHAR' });
    expect(decoded[0].dispatchEvent.seriesIndex).toBe(2);
    expect(decoded[1].value).toBe(1297728000000);
  });
  it('is URL safe and empty for no filters', () => {
    expect(encodeFilters([])).toBe('');
    expect(encodeFilters([f({ value: '???>>>' })])).toMatch(/^[A-Za-z0-9_-]+$/);
  });
  it('ignores corrupted input', () => {
    expect(decodeFilters(undefined)).toEqual([]);
    expect(decodeFilters('%%%not-base64')).toEqual([]);
    expect(decodeFilters(encodeFilters([f()]).slice(0, 8))).toEqual([]);
    expect(decodeFilters(btoa('{"a":1}'))).toEqual([]);
  });
});
