import { describe, it, expect } from 'vitest';
import { buildBreadcrumbs } from './breadcrumbs.js';

const lookup = {
  dataApp: (n) => ({ App: 'My app' })[n],
  dashboard: (n) => ({ D: 'My dashboard' })[n],
  dataSource: (n) => ({ s: 'Source label' })[n]
};

describe('buildBreadcrumbs', () => {
  it('has no trail on the home page or unknown routes', () => {
    expect(buildBreadcrumbs('/')).toEqual([]);
    expect(buildBreadcrumbs(null)).toEqual([]);
    expect(buildBreadcrumbs('/nope')).toEqual([]);
  });
  it('data app page', () => {
    expect(buildBreadcrumbs('/data_app/[data_app_name]', { data_app_name: 'App' }, '/b', lookup)).toEqual([{ label: 'My app' }]);
  });
  it('dashboard inside a data app links back to the app; Build adds a step', () => {
    const params = { data_app_name: 'App', dashboard_name: 'D' };
    expect(buildBreadcrumbs('/data_app/[data_app_name]/dashboard/[dashboard_name]', params, '/b', lookup)).toEqual([
      { label: 'My app', href: '/b/data_app/App' },
      { label: 'My dashboard' }
    ]);
    expect(buildBreadcrumbs('/data_app/[data_app_name]/dashboard/[dashboard_name]/edit', params, '/b', lookup)).toEqual([
      { label: 'My app', href: '/b/data_app/App' },
      { label: 'My dashboard', href: '/b/data_app/App/dashboard/D' },
      { label: 'Build' }
    ]);
  });
  it('standalone dashboards', () => {
    expect(buildBreadcrumbs('/dashboard/[dashboard_name]', { dashboard_name: 'D' }, '', lookup)).toEqual([{ label: 'Dashboards' }, { label: 'My dashboard' }]);
    expect(buildBreadcrumbs('/dashboard/new')).toEqual([{ label: 'Dashboards' }, { label: 'New dashboard' }]);
  });
  it('data sources', () => {
    expect(buildBreadcrumbs('/data_sources')).toEqual([{ label: 'Data sources' }]);
    expect(buildBreadcrumbs('/data_sources/[data_source_name]', { data_source_name: 's' }, '/b', lookup)).toEqual([
      { label: 'Data sources', href: '/b/data_sources' },
      { label: 'Source label' }
    ]);
  });
  it('falls back to the raw name when no label is known', () => {
    expect(buildBreadcrumbs('/dashboard/[dashboard_name]', { dashboard_name: 'Zed' })[1].label).toBe('Zed');
  });
  it('new data app and assets', () => {
    expect(buildBreadcrumbs('/data_app/new')).toEqual([{ label: 'New data app' }]);
    expect(buildBreadcrumbs('/assets_management')).toEqual([{ label: 'Manage assets' }]);
  });
});
