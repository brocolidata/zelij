// Pure helpers for immutable updates of arrays of { name, ... } objects.

/** Appends `item` unless an item with the same name exists. Returns the same array if unchanged. */
export function addUniqueByName(list, item) {
  if (list.some((i) => i.name === item.name)) return list;
  return [...list, item];
}

/** Removes the item with the given name. Returns the same array if not found. */
export function removeByName(list, name) {
  if (!list.some((i) => i.name === name)) return list;
  return list.filter((i) => i.name !== name);
}

/** Shallow-merges `updates` into the item with the given name. Returns the same array if not found. */
export function updateByName(list, name, updates) {
  const index = list.findIndex((i) => i.name === name);
  if (index === -1) return list;
  return list.map((item, i) => (i === index ? { ...item, ...updates } : item));
}

/** Returns the item with the given name, or {} when missing. */
export function findByName(list, name) {
  return list.find((i) => i.name === name) || {};
}

/** Adds trimmed dashboard names that are not yet in the data app. Returns the same object if nothing is added. */
export function withDashboardsAdded(dataApp, dashboardNames) {
  const current = Array.isArray(dataApp.dashboards) ? dataApp.dashboards : [];
  const existing = new Set(current);
  const toAdd = [];
  for (const raw of dashboardNames) {
    const name = raw.trim();
    if (!existing.has(name)) {
      toAdd.push(name);
      existing.add(name);
    }
  }
  if (!toAdd.length) return dataApp;
  return { ...dataApp, dashboards: [...current, ...toAdd] };
}

/** Appends items from `incoming` whose name is not already in `list` (idempotent startup merge). */
export function mergeByName(list, incoming) {
  const names = new Set(list.map((i) => i.name));
  const fresh = incoming.filter((i) => !names.has(i.name));
  return fresh.length ? [...list, ...fresh] : list;
}
