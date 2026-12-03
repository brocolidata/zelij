import { test, expect } from 'vitest';
import { mergeConfigs, validateConfig } from './config_lib.js';

test('mergeConfigs concatenates mergeable keys', () => {
  const m = mergeConfigs([{ dashboards: [{ name: 'a' }] }, { dashboards: [{ name: 'b' }], data_apps: [] }]);
  expect(m.dashboards.map((d) => d.name)).toEqual(['a', 'b']);
});

test('valid config has no errors', () => {
  const { errors } = validateConfig({
    data_sources: [{ name: 'ds', path: 'x.parquet' }],
    dashboards: [{ name: 'd', tiles: [{ id: 1, chart: { configuration: { dataset: 'ds' } } }] }],
    data_apps: [{ name: 'app', dashboards: ['d'] }]
  });
  expect(errors).toEqual([]);
});

test('detects broken references and duplicates', () => {
  const { errors } = validateConfig({
    data_sources: [{ name: 'ds', path: 'x' }, { name: 'ds', path: 'y' }],
    dashboards: [{ name: 'd', tiles: [{ id: 1, chart: { configuration: { dataset: 'nope' } } }] }],
    data_apps: [{ name: 'app', dashboards: ['missing'] }]
  });
  expect(errors).toHaveLength(3);
});

test('detects missing data file', () => {
  const { errors } = validateConfig(
    { data_sources: [{ name: 'ds', path: 'nope.parquet' }] },
    { dataFolder: '/tmp' }
  );
  expect(errors).toHaveLength(1);
});
