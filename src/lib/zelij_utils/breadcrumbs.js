// Breadcrumb trail for a route. Pure: labels come from `lookup` so it can be tested without stores.

/**
 * @param {string|null|undefined} routeId SvelteKit route id
 * @param {Record<string,string>} params route params
 * @param {string} base app base path
 * @param {{ dataApp?: (name:string)=>string|undefined, dashboard?: (name:string)=>string|undefined, dataSource?: (name:string)=>string|undefined }} lookup label lookups
 * @returns {{ label: string, href?: string }[]} trail without the leading "Home" (the caller adds it); last item has no href
 */
export function buildBreadcrumbs(routeId, params = {}, base = '', lookup = {}) {
  if (!routeId || routeId === '/') return [];
  const label = (kind, name) => lookup[kind]?.(name) || name;
  const trail = [];

  if (routeId.startsWith('/data_sources')) {
    trail.push({ label: 'Data sources', href: `${base}/data_sources` });
    if (params.data_source_name) trail.push({ label: label('dataSource', params.data_source_name) });
    return finish(trail);
  }
  if (routeId.startsWith('/assets_management')) return [{ label: 'Manage assets' }];

  const inApp = routeId.startsWith('/data_app/');
  if (inApp) {
    trail.push({ label: label('dataApp', params.data_app_name), href: `${base}/data_app/${params.data_app_name}` });
  } else if (routeId.startsWith('/dashboard/')) {
    trail.push({ label: 'Dashboards' });
  } else {
    return [];
  }

  const isNew = routeId.endsWith('/new');
  if (routeId === '/data_app/new') return [{ label: 'New data app' }];
  if (routeId === '/data_app/[data_app_name]') return finish(inApp ? trail.slice(0, 1) : trail);

  if (isNew) {
    trail.push({ label: 'New dashboard' });
    return finish(trail);
  }
  if (params.dashboard_name) {
    const root = inApp
      ? `${base}/data_app/${params.data_app_name}/dashboard/${params.dashboard_name}`
      : `${base}/dashboard/${params.dashboard_name}`;
    const editing = routeId.endsWith('/edit');
    trail.push({ label: label('dashboard', params.dashboard_name), href: editing ? root : undefined });
    if (editing) trail.push({ label: 'Build' });
  }
  return finish(trail);
}

// the last crumb is the current page: no link
function finish(trail) {
  return trail.map((c, i) => (i === trail.length - 1 ? { label: c.label } : c));
}
