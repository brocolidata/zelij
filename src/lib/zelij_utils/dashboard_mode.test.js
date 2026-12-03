import { describe, it, expect } from 'vitest';
import { getDashboardMode, dashboardURL, dashboardEditURL } from './dashboard_mode.js';

describe('getDashboardMode', () => {
  it('analyze mode for standalone and data app dashboards', () => {
    expect(getDashboardMode('/dashboard/[dashboard_name]', { dashboard_name: 'D' }, '/b')).toEqual({
      mode: 'analyze', isNew: false, buildURL: '/b/dashboard/D/edit', analyzeURL: '/b/dashboard/D'
    });
    expect(getDashboardMode('/data_app/[data_app_name]/dashboard/[dashboard_name]', { data_app_name: 'A', dashboard_name: 'D' })).toMatchObject({
      mode: 'analyze', buildURL: '/data_app/A/dashboard/D/edit', analyzeURL: '/data_app/A/dashboard/D'
    });
  });
  it('build mode on edit routes', () => {
    expect(getDashboardMode('/dashboard/[dashboard_name]/edit', { dashboard_name: 'D' }).mode).toBe('build');
    expect(getDashboardMode('/data_app/[data_app_name]/dashboard/[dashboard_name]/edit', { data_app_name: 'A', dashboard_name: 'D' }).mode).toBe('build');
  });
  it('new dashboards can only be built (nothing to analyze yet)', () => {
    expect(getDashboardMode('/dashboard/new')).toEqual({ mode: 'build', isNew: true, buildURL: null, analyzeURL: null });
    expect(getDashboardMode('/data_app/[data_app_name]/dashboard/new', { data_app_name: 'A' }).isNew).toBe(true);
  });
  it('is null outside dashboards', () => {
    expect(getDashboardMode('/data_sources')).toBeNull();
    expect(getDashboardMode('/')).toBeNull();
    expect(getDashboardMode(null)).toBeNull();
  });
});

describe('dashboardURL', () => {
  it('builds the analyze URL', () => {
    expect(dashboardURL('D', '', '/b')).toBe('/b/dashboard/D');
    expect(dashboardURL('D', 'A')).toBe('/data_app/A/dashboard/D');
  });
});

describe('dashboardEditURL', () => {
  it('appends /edit', () => {
    expect(dashboardEditURL('D', 'A', '/b')).toBe('/b/data_app/A/dashboard/D/edit');
    expect(dashboardEditURL('D')).toBe('/dashboard/D/edit');
  });
});
