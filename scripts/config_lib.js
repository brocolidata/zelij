import fs from 'fs-extra';
import path from 'path';

export const mergeableKeys = ['dashboards', 'data_sources', 'data_apps'];

/** Merge parsed YAML objects; mergeable keys are concatenated as arrays. */
export function mergeConfigs(configs) {
  const merged = {};
  for (const config of configs) {
    if (!config || typeof config !== 'object') continue;
    for (const key of Object.keys(config)) {
      if (mergeableKeys.includes(key)) {
        merged[key] = [...(merged[key] ?? []), ...(config[key] ?? [])];
      } else if (merged[key] && typeof merged[key] === 'object' && typeof config[key] === 'object') {
        merged[key] = { ...merged[key], ...config[key] };
      } else if (!merged[key]) {
        merged[key] = config[key];
      }
    }
  }
  return merged;
}

/**
 * Validate a merged config. Returns { errors: string[], warnings: string[] }.
 * @param {object} config merged config
 * @param {{dataFolder?: string}} [opts] if dataFolder is set, data source paths are checked on disk
 */
export function validateConfig(config, opts = {}) {
  const errors = [];
  const warnings = [];
  const dataSources = config.data_sources ?? [];
  const dashboards = config.dashboards ?? [];
  const dataApps = config.data_apps ?? [];

  const checkUnique = (kind, items) => {
    const seen = new Set();
    items.forEach((item, i) => {
      if (!item?.name) return errors.push(`${kind}[${i}]: missing "name"`);
      if (seen.has(item.name)) errors.push(`${kind}: duplicate name "${item.name}"`);
      seen.add(item.name);
    });
  };
  checkUnique('data_sources', dataSources);
  checkUnique('dashboards', dashboards);
  checkUnique('data_apps', dataApps);

  for (const ds of dataSources) {
    if (!ds?.path) {
      errors.push(`data_source "${ds?.name}": missing "path"`);
    } else if (opts.dataFolder && !/^[a-z]+:\/\//i.test(ds.path)) {
      if (!fs.pathExistsSync(path.join(opts.dataFolder, ds.path))) {
        errors.push(`data_source "${ds.name}": file not found "${ds.path}" in ${opts.dataFolder}`);
      }
    }
  }

  const dsNames = new Set(dataSources.map((d) => d?.name));
  const dashNames = new Set(dashboards.map((d) => d?.name));

  for (const dash of dashboards) {
    for (const tile of dash?.tiles ?? []) {
      const ds = tile?.chart?.configuration?.dataset;
      if (ds && !dsNames.has(ds)) {
        errors.push(`dashboard "${dash.name}" tile ${tile.id ?? '?'}: unknown dataset "${ds}"`);
      }
    }
  }

  for (const app of dataApps) {
    for (const d of app?.dashboards ?? []) {
      if (!dashNames.has(d)) errors.push(`data_app "${app.name}": unknown dashboard "${d}"`);
    }
  }

  if (!dataSources.length) warnings.push('no data_sources defined');
  return { errors, warnings };
}
