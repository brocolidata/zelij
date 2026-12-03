import { describe, it, expect, vi, beforeEach } from 'vitest';
import { get } from 'svelte/store';

vi.mock('$lib/zelij_utils/zelij_config', () => ({
  getDashboards: () => [{ name: 'd1' }],
  getDataApps: () => [{ name: 'app1', dashboards: ['d1'] }],
  getDataSources: () => [{ name: 'ds1', path: 'x.parquet' }],
}));
vi.mock('$lib/zelij_utils/duckdb', () => ({
  fetchTableColumns: vi.fn(async (name) => [{ label: 'c', value: 'c', type: 'VARCHAR', table: name }]),
}));

import * as stores from '../stores.js';
import { fetchTableColumns } from '$lib/zelij_utils/duckdb';

beforeEach(() => {
  stores.dashboardsIndex.set([]);
  stores.dataAppsIndex.set([]);
  stores.dataSourcesIndex.set([]);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('stores', () => {
  it('initializeAppStores loads configuration', () => {
    stores.initializeAppStores();
    expect(get(stores.dashboardsIndex)).toEqual([{ name: 'd1' }]);
    expect(get(stores.dataAppsIndex)).toHaveLength(1);
    expect(get(stores.dataSourcesIndex)).toHaveLength(1);
  });

  it('createDashboard prevents duplicates; dashboardNameExists works', () => {
    stores.createDashboard({ name: 'a' });
    stores.createDashboard({ name: 'a' });
    expect(get(stores.dashboardsIndex)).toHaveLength(1);
    expect(stores.dashboardNameExists('a')).toBe(true);
    expect(stores.dashboardNameExists('b')).toBe(false);
  });

  it('saveDashboard creates then updates (no lost edits on a second save)', () => {
    stores.saveDashboard({ name: 'n', label: 'v1' });
    stores.saveDashboard({ name: 'n', label: 'v2' });
    expect(get(stores.dashboardsIndex)).toEqual([{ name: 'n', label: 'v2' }]);
  });

  it('updateDashboard / getDashboardByName / deleteDashboard', () => {
    stores.createDashboard({ name: 'a', label: 'A' });
    stores.updateDashboard('a', { label: 'B' });
    expect(stores.getDashboardByName('a').label).toBe('B');
    stores.deleteDashboard('a');
    expect(stores.getDashboardByName('a')).toEqual({});
  });

  it('data apps: add dashboards, resolve dashboards, delete without throwing on missing', () => {
    stores.createDashboard({ name: 'd1' });
    stores.createDataApp({ name: 'app', dashboards: [] });
    stores.addDashboardToDataApp('app', 'd1');
    stores.addDashboardToDataApp('app', 'd1');
    stores.addDashboardToDataApp('missing', 'd1');
    const app = stores.getDataAppByName('app');
    expect(app.dashboards).toEqual(['d1']);
    expect(stores.getDashboardsForDataApp(app.dashboards)).toEqual([{ name: 'd1' }]);
    expect(stores.getDashboardsForDataApp(undefined)).toEqual([]);
    expect(() => stores.deleteDataApp('missing')).not.toThrow();
    stores.deleteDataApp('app');
    expect(get(stores.dataAppsIndex)).toEqual([]);
  });

  it('createDataSource fetches columns; getDatasetColumns reads them', async () => {
    await stores.createDataSource({ name: 'f.parquet' }, 'ds', 'DS');
    const ds = stores.getDataSourceByName('ds');
    expect(ds).toMatchObject({ name: 'ds', label: 'DS', path: 'f.parquet', definition_source: 'in-memory' });
    expect(stores.getDatasetColumns('ds')).toHaveLength(1);
    expect(stores.getDatasetColumns('nope')).toBeUndefined();
  });

  it('updateDataSourcesWithColumnTypes only fetches missing columns and tolerates errors', async () => {
    stores.dataSourcesIndex.set([{ name: 'a' }, { name: 'b', columns: [1] }, { name: 'bad' }]);
    vi.mocked(fetchTableColumns).mockClear();
    vi.mocked(fetchTableColumns).mockImplementation(async (n) => {
      if (n === 'bad') throw new Error('x');
      return ['col'];
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await stores.updateDataSourcesWithColumnTypes();
    const [a, b, bad] = get(stores.dataSourcesIndex);
    expect(a.columns).toEqual(['col']);
    expect(b.columns).toEqual([1]);
    expect(bad.columns).toEqual([]);
    expect(fetchTableColumns).toHaveBeenCalledTimes(2);
  });

  it('deleteAsset only deletes the requested asset type (no fall-through)', () => {
    stores.dashboardsIndex.set([{ name: 'same' }]);
    stores.dataAppsIndex.set([{ name: 'same' }]);
    stores.dataSourcesIndex.set([{ name: 'same' }]);
    stores.deleteAsset('data_sources', 'same');
    expect(get(stores.dataSourcesIndex)).toEqual([]);
    expect(get(stores.dataAppsIndex)).toHaveLength(1);
    expect(get(stores.dashboardsIndex)).toHaveLength(1);
    stores.deleteAsset('dashboards', 'same');
    expect(get(stores.dashboardsIndex)).toEqual([]);
    expect(get(stores.dataAppsIndex)).toHaveLength(1);
  });
});
