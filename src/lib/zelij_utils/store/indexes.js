import { writable } from 'svelte/store';
import { localStorageStore } from '$lib/zelij_utils/localStorage_stores.js';

export const dataLoaded = writable(false);

export const dashboardsIndex = localStorageStore('dashboardsIndex', []);
export const dataAppsIndex = localStorageStore('dataAppsIndex', []);
export const dataSourcesIndex = localStorageStore('dataSourcesIndex', []);

export function createFiltersStore() {
  return writable([]);
}
