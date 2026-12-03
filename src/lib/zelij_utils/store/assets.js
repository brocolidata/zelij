import { initializeDashboards, deleteDashboard } from './dashboards.js';
import { initializeDataApps, deleteDataApp } from './data_apps.js';
import { initializeDataSources, deleteDataSource } from './data_sources.js';

export function initializeAppStores() {
  initializeDashboards();
  initializeDataApps();
  initializeDataSources();
}

/** Deletes one asset. assetType: 'data_sources' | 'data_apps' | 'dashboards' */
export function deleteAsset(assetType, assetName) {
  switch (assetType) {
    case 'data_sources':
      return deleteDataSource(assetName);
    case 'data_apps':
      return deleteDataApp(assetName);
    case 'dashboards':
      return deleteDashboard(assetName);
    default:
      console.warn(`Unknown asset type "${assetType}".`);
  }
}
