import { describe, it, expect, vi } from 'vitest';
import { createSourceLoader } from './source_loader.js';

const setup = (load) => {
  const statuses = [];
  const loader = createSourceLoader({ load, onStatus: (name, s) => statuses.push([name, s.state]) });
  return { loader, statuses };
};

describe('createSourceLoader', () => {
  it('loads a source once, even with concurrent requests', async () => {
    const load = vi.fn(async () => {});
    const { loader, statuses } = setup(load);
    await Promise.all([loader.ensure('a'), loader.ensure('a')]);
    await loader.ensure('a');
    expect(load).toHaveBeenCalledTimes(1);
    expect(statuses).toEqual([['a', 'loading'], ['a', 'ready']]);
  });

  it('loads different sources in parallel', async () => {
    const started = [];
    let release;
    const gate = new Promise((r) => (release = r));
    const { loader } = setup(async (n) => { started.push(n); await gate; });
    const all = loader.ensureMany(['a', 'b', 'a']);
    await Promise.resolve(); await Promise.resolve();
    expect(started.sort()).toEqual(['a', 'b']); // both started before either finished
    release();
    await all;
  });

  it('reports errors and allows a retry', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce();
    const statuses = [];
    const loader = createSourceLoader({ load, onStatus: (n, s) => statuses.push(s) });
    await expect(loader.ensure('a')).rejects.toThrow('boom');
    expect(statuses.at(-1)).toEqual({ state: 'error', error: 'boom' });
    await loader.ensure('a'); // automatically retried
    expect(statuses.at(-1)).toEqual({ state: 'ready' });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('retry() forces a reload', async () => {
    const load = vi.fn(async () => {});
    const { loader } = setup(load);
    await loader.ensure('a');
    await loader.retry('a');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('markReady skips loading', async () => {
    const load = vi.fn();
    const { loader, statuses } = setup(load);
    loader.markReady('up');
    await loader.ensure('up');
    expect(load).not.toHaveBeenCalled();
    expect(statuses).toEqual([['up', 'ready']]);
  });
});
