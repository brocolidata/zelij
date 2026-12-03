import { get } from 'svelte/store';
import { getDashboards } from '$lib/zelij_utils/zelij_config';
import { dashboardsIndex } from './indexes.js';
import { addUniqueByName, removeByName, updateByName, findByName, mergeByName } from './collection.js';

export function initializeDashboards() {
  const initial = getDashboards();
  if (Array.isArray(initial)) {
    dashboardsIndex.update((current) => mergeByName(current, initial));
  } else {
    console.warn('initializeDashboards: dashboards from configuration is not an array.');
  }
}

export function createDashboard(dashboard) {
  dashboardsIndex.update((current) => {
    const next = addUniqueByName(current, dashboard);
    if (next === current) console.warn(`Dashboard with name "${dashboard.name}" already exists.`);
    return next;
  });
}

export function dashboardNameExists(name) {
  return get(dashboardsIndex).some((d) => d.name === name);
}

export function deleteDashboard(name) {
  dashboardsIndex.update((current) => {
    const next = removeByName(current, name);
    if (next === current) console.warn(`Dashboard with name "${name}" does not exist.`);
    return next;
  });
}

export function updateDashboard(name, updates) {
  dashboardsIndex.update((current) => {
    const next = updateByName(current, name, updates);
    if (next === current) console.warn(`Dashboard with name "${name}" does not exist.`);
    return next;
  });
}

/** @returns the dashboard, or {} if not found */
export function getDashboardByName(name) {
  return findByName(get(dashboardsIndex), name);
}

/** Creates the dashboard, or updates it if it already exists (e.g. saving a new dashboard twice). */
export function saveDashboard(dashboard) {
  if (dashboardNameExists(dashboard.name)) {
    updateDashboard(dashboard.name, dashboard);
  } else {
    createDashboard(dashboard);
  }
}
