import { describe, it, expect } from 'vitest';
import { addUniqueByName, removeByName, updateByName, findByName, withDashboardsAdded, mergeByName } from './collection.js';

describe('collection helpers', () => {
  const list = [{ name: 'a', v: 1 }, { name: 'b', v: 2 }];

  it('addUniqueByName appends or returns same reference', () => {
    expect(addUniqueByName(list, { name: 'c' })).toHaveLength(3);
    expect(addUniqueByName(list, { name: 'a' })).toBe(list);
  });
  it('removeByName removes or returns same reference', () => {
    expect(removeByName(list, 'a')).toEqual([{ name: 'b', v: 2 }]);
    expect(removeByName(list, 'zzz')).toBe(list);
  });
  it('updateByName merges without mutating', () => {
    const next = updateByName(list, 'b', { v: 9, x: 1 });
    expect(next[1]).toEqual({ name: 'b', v: 9, x: 1 });
    expect(list[1]).toEqual({ name: 'b', v: 2 });
    expect(updateByName(list, 'zzz', {})).toBe(list);
  });
  it('findByName returns {} when missing', () => {
    expect(findByName(list, 'a')).toBe(list[0]);
    expect(findByName(list, 'zzz')).toEqual({});
  });
  it('withDashboardsAdded trims, dedupes, and is stable when nothing changes', () => {
    const app = { name: 'x', dashboards: ['d1'] };
    expect(withDashboardsAdded(app, [' d2 ', 'd1', 'd2']).dashboards).toEqual(['d1', 'd2']);
    expect(withDashboardsAdded(app, ['d1'])).toBe(app);
    expect(withDashboardsAdded({ name: 'y' }, ['d']).dashboards).toEqual(['d']);
  });

  it('mergeByName adds only unseen names and is idempotent', () => {
    const merged = mergeByName([{ name: 'a', edited: true }], [{ name: 'a' }, { name: 'b' }]);
    expect(merged).toEqual([{ name: 'a', edited: true }, { name: 'b' }]);
    expect(mergeByName(merged, [{ name: 'b' }])).toBe(merged);
  });
});
