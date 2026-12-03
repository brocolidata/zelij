import { get } from 'svelte/store';
import { getDataApps } from '$lib/zelij_utils/zelij_config';
import { dataAppsIndex, dashboardsIndex } from './indexes.js';
import { addUniqueByName, removeByName, findByName, withDashboardsAdded, mergeByName } from './collection.js';

export function initializeDataApps() {
  const initial = getDataApps();
  if (Array.isArray(initial)) {
    dataAppsIndex.update((current) => mergeByName(current, initial));
  } else {
    console.warn('initializeDataApps: data apps from configuration is not an array.');
  }
}

export function createDataApp(dataApp) {
  dataAppsIndex.update((current) => {
    const next = addUniqueByName(current, dataApp);
    if (next === current) console.warn(`Data app with name "${dataApp.name}" already exists.`);
    return next;
  });
}

export function deleteDataApp(name) {
  dataAppsIndex.update((current) => {
    const next = removeByName(current, name);
    if (next === current) console.warn(`Data app with name "${name}" does not exist.`);
    return next;
  });
}

/** @returns the data app, or {} if not found */
export function getDataAppByName(name) {
  return findByName(get(dataAppsIndex), name);
}

export function getDashboardsForDataApp(dashboardNames) {
  if (!dashboardNames) return [];
  const all = get(dashboardsIndex);
  return dashboardNames.flatMap((name) => all.filter((d) => d.name === name));
}

export function updateDashboardsInDataApp(dataAppName, dashboardNames) {
  dataAppsIndex.update((current) => {
    if (!current.some((da) => da.name === dataAppName)) {
      console.warn(`DataApp with name "${dataAppName}" does not exist.`);
      return current;
    }
    return current.map((da) => (da.name === dataAppName ? withDashboardsAdded(da, dashboardNames) : da));
  });
}

export function addDashboardToDataApp(dataAppName, dashboardName) {
  updateDashboardsInDataApp(dataAppName, [dashboardName]);
}
