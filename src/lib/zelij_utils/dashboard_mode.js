// Which dashboard mode (Build | Analyze) a route is in, and where each mode lives.

/**
 * @param {string|null|undefined} routeId SvelteKit route id, e.g. '/dashboard/[dashboard_name]/edit'
 * @param {Record<string,string>} params route params
 * @param {string} base app base path
 * @returns {null | { mode: 'build'|'analyze', isNew: boolean, buildURL: string|null, analyzeURL: string|null }}
 */
export function getDashboardMode(routeId, params = {}, base = '') {
  if (!routeId) return null;
  const inApp = routeId.startsWith('/data_app/[data_app_name]/dashboard/');
  const standalone = routeId.startsWith('/dashboard/');
  if (!inApp && !standalone) return null;

  const isNew = routeId.endsWith('/new');
  const mode = routeId.endsWith('/edit') || isNew ? 'build' : 'analyze';
  if (isNew) return { mode, isNew, buildURL: null, analyzeURL: null };

  const root = inApp
    ? `${base}/data_app/${params.data_app_name}/dashboard/${params.dashboard_name}`
    : `${base}/dashboard/${params.dashboard_name}`;
  return { mode, isNew: false, buildURL: `${root}/edit`, analyzeURL: root };
}

/** URL of a dashboard's Analyze page. */
export function dashboardURL(name, dataAppName = '', base = '') {
  return dataAppName ? `${base}/data_app/${dataAppName}/dashboard/${name}` : `${base}/dashboard/${name}`;
}

/** URL of a dashboard's Build (edit) page. */
export function dashboardEditURL(name, dataAppName = '', base = '') {
  return `${dashboardURL(name, dataAppName, base)}/edit`;
}
