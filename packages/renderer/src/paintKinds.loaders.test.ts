import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  _resetPaintDrawKindsForTests, getPaintDrawKind, isPaintKindKnown, registerPaintDrawKind, registerPaintDrawKindLoader,
  warmPaintKinds, type PaintDrawKind,
} from './paintKinds';
import { _resetProgramRegistryForTests } from './shaders/registerProgram';

afterEach(() => _resetPaintDrawKindsForTests());

const never = () => new Promise<PaintDrawKind>(() => {});

describe('registerPaintDrawKindLoader', () => {
  it('uncovers the older loader when the newer one is disposed', () => {
    const older = vi.fn(never);
    registerPaintDrawKindLoader('stacked', older);
    const off = registerPaintDrawKindLoader('stacked', vi.fn(never));
    off();
    getPaintDrawKind('stacked');
    expect(older).toHaveBeenCalledTimes(1);
  });

  it('removes only a buried loader when it is disposed', () => {
    const off = registerPaintDrawKindLoader('stacked', vi.fn(never));
    const newer = vi.fn(never);
    registerPaintDrawKindLoader('stacked', newer);
    off();
    expect(isPaintKindKnown('stacked')).toBe(true);
    getPaintDrawKind('stacked');
    expect(newer).toHaveBeenCalledTimes(1);
  });

  it('rejects a warm-up when a loader rejects without an error value', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => error.mockRestore());
    registerPaintDrawKindLoader('stalled', never);
    registerPaintDrawKindLoader('rejected', () => Promise.reject());
    await expect(warmPaintKinds(['stalled', 'rejected'])).rejects.toBeUndefined();
    await expect(warmPaintKinds(['stalled', 'rejected'])).rejects.toBeUndefined();
  });

  it('accepts a directly registered kind when its loader fails in the same turn', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => error.mockRestore());
    let reject!: (error: Error) => void;
    registerPaintDrawKindLoader('direct', () => new Promise((_resolve, fail) => { reject = fail; }));
    const warming = warmPaintKinds(['direct']);
    reject(new Error('offline'));
    await Promise.resolve();
    registerPaintDrawKind({ id: 'direct', bind: () => null });
    await expect(warming).resolves.toBeUndefined();
  });

  it('calls a loader declared over one whose load failed', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    registerPaintDrawKindLoader('retry', () => Promise.reject(new Error('offline')));
    await expect(warmPaintKinds(['retry'])).rejects.toThrow('offline');
    const kind = { id: 'retry' } as PaintDrawKind;
    const newer = vi.fn(() => Promise.resolve(kind));
    registerPaintDrawKindLoader('retry', newer);
    await warmPaintKinds(['retry']);
    expect(newer).toHaveBeenCalledTimes(1);
    expect(getPaintDrawKind('retry')).toBe(kind);
    error.mockRestore();
  });

  it('registers nothing from a load its loader was displaced during, and answers with the new one', async () => {
    let finish!: (kind: PaintDrawKind) => void;
    registerPaintDrawKindLoader('slow', () => new Promise<PaintDrawKind>((r) => { finish = r; }));
    const warming = warmPaintKinds(['slow']);
    const kind = { id: 'slow' } as PaintDrawKind;
    registerPaintDrawKindLoader('slow', () => Promise.resolve(kind));
    finish({ id: 'slow' } as PaintDrawKind);
    await warming;
    expect(getPaintDrawKind('slow')).toBe(kind);
  });

  it('removes the kind a loader registered when the loader is disposed', async () => {
    const off = registerPaintDrawKindLoader('owned', () => Promise.resolve({ id: 'owned' } as PaintDrawKind));
    await warmPaintKinds(['owned']);
    expect(getPaintDrawKind('owned')).toBeDefined();
    off();
    expect(getPaintDrawKind('owned')).toBeUndefined();
    expect(isPaintKindKnown('owned')).toBe(false);
  });

  it('registers nothing from a load that finishes after its loader was disposed', async () => {
    let finish!: (kind: PaintDrawKind) => void;
    const off = registerPaintDrawKindLoader('gone', () => new Promise<PaintDrawKind>((r) => { finish = r; }));
    const warming = warmPaintKinds(['gone']);
    off();
    finish({ id: 'gone' } as PaintDrawKind);
    await expect(warming).rejects.toThrow('"gone"');
    expect(getPaintDrawKind('gone')).toBeUndefined();
  });

  it('loads the loader a displacing one uncovers, though its own load ran while it was displaced', async () => {
    const kind = { id: 'under' } as PaintDrawKind;
    let finish!: (kind: PaintDrawKind) => void;
    const older = vi.fn()
      .mockImplementationOnce(() => new Promise<PaintDrawKind>((r) => { finish = r; }))
      .mockImplementation(() => Promise.resolve(kind));
    registerPaintDrawKindLoader('under', older);
    const warming = warmPaintKinds(['under']);
    const off = registerPaintDrawKindLoader('under', () => Promise.resolve({ id: 'under' } as PaintDrawKind));
    finish(kind);
    await warming;
    off();
    expect(getPaintDrawKind('under')).toBeUndefined();
    await warmPaintKinds(['under']);
    expect(older).toHaveBeenCalledTimes(2);
    expect(getPaintDrawKind('under')).toBe(kind);
  });
});

describe('registerPaintDrawKindLoader, edge cases', () => {
  const quietErrors = () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => error.mockRestore());
    return error;
  };

  it('treats a loader that throws before returning a promise as a failed load, reported once', async () => {
    const error = quietErrors();
    const load = vi.fn((): Promise<PaintDrawKind> => { throw new Error('sync'); });
    registerPaintDrawKindLoader('sync', load);
    expect(() => getPaintDrawKind('sync')).not.toThrow();
    expect(() => getPaintDrawKind('sync')).not.toThrow();
    await expect(warmPaintKinds(['sync'])).rejects.toThrow('sync');
    expect(load).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('answers with the live loader when a displaced one fails, and tries the displaced one again once uncovered', async () => {
    const error = quietErrors();
    let fail!: (err: Error) => void;
    const kind = { id: 'flaky' } as PaintDrawKind;
    const older = vi.fn()
      .mockImplementationOnce(() => new Promise<PaintDrawKind>((_, reject) => { fail = reject; }))
      .mockImplementation(() => Promise.resolve(kind));
    registerPaintDrawKindLoader('flaky', older);
    const warming = warmPaintKinds(['flaky']);
    const off = registerPaintDrawKindLoader('flaky', () => Promise.resolve({ id: 'flaky' } as PaintDrawKind));
    fail(new Error('offline'));
    await warming;
    expect(error).not.toHaveBeenCalled();
    off();
    await warmPaintKinds(['flaky']);
    expect(older).toHaveBeenCalledTimes(2);
    expect(getPaintDrawKind('flaky')).toBe(kind);
  });

  it('starts no load on lookup when the loader says its kind has landed', () => {
    const load = vi.fn(never);
    registerPaintDrawKindLoader('own', load, { register: () => () => {}, has: () => true });
    getPaintDrawKind('own');
    expect(load).not.toHaveBeenCalled();
  });

  it('starts the load on lookup when the draw half is registered elsewhere but the loader says the kind has not landed', () => {
    registerPaintDrawKind({ id: 'half' });
    const load = vi.fn(never);
    registerPaintDrawKindLoader('half', load, { register: () => () => {}, has: () => false });
    getPaintDrawKind('half');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('calls a loader declared over one that already landed, and the older one again once uncovered', async () => {
    const first = { id: 'over' } as PaintDrawKind;
    const second = { id: 'over' } as PaintDrawKind;
    const older = vi.fn(() => Promise.resolve(first));
    registerPaintDrawKindLoader('over', older);
    await warmPaintKinds(['over']);
    const off = registerPaintDrawKindLoader('over', () => Promise.resolve(second));
    await warmPaintKinds(['over']);
    expect(getPaintDrawKind('over')).toBe(second);
    off();
    await warmPaintKinds(['over']);
    expect(older).toHaveBeenCalledTimes(2);
    expect(getPaintDrawKind('over')).toBe(first);
  });

  it('releases the programs of every registered kind on a test reset', () => {
    onTestFinished(() => _resetProgramRegistryForTests());
    registerPaintDrawKind({ id: 'x', programs: { p: { glsl: { frag: 'void main() { /* a */ }' } } } });
    _resetPaintDrawKindsForTests();
    expect(() => registerPaintDrawKind({ id: 'x', programs: { p: { glsl: { frag: 'void main() { /* b */ }' } } } }))
      .not.toThrow();
  });
});

it('warms the replacement of a loader that never settles', async () => {
  registerPaintDrawKindLoader('slow', never, { fallback: true });
  const warming = warmPaintKinds(['slow']);
  const kind = { id: 'slow' };
  registerPaintDrawKindLoader('slow', async () => kind);
  await warming;
  expect(getPaintDrawKind('slow')).toBe(kind);
}, 500);

it('rejects when another loader synchronously removes a kind before it starts', async () => {
  const off = registerPaintDrawKindLoader('gone', never);
  registerPaintDrawKindLoader('first', async () => {
    off();
    return { id: 'first' };
  });
  await expect(warmPaintKinds(['first', 'gone'])).rejects.toThrow('lost its loader');
});

it('warms a replacement installed while registering a loaded kind', async () => {
  const replacement = { id: 'swap' };
  registerPaintDrawKindLoader('swap', async () => ({ id: 'swap' }), {
    fallback: true,
    register(entry) {
      const drop = registerPaintDrawKind(entry);
      registerPaintDrawKindLoader('swap', async () => replacement);
      return drop;
    },
  });
  await warmPaintKinds(['swap']);
  expect(getPaintDrawKind('swap')).toBe(replacement);
});

it('reloads after a competing registration disappears while another kind loads', async () => {
  const kind = { id: 'temporary' };
  let finishFirst!: (entry: PaintDrawKind) => void;
  let finishOther!: (entry: PaintDrawKind) => void;
  const first = new Promise<PaintDrawKind>((resolve) => { finishFirst = resolve; });
  const other = new Promise<PaintDrawKind>((resolve) => { finishOther = resolve; });
  const load = vi.fn(async () => kind).mockImplementationOnce(() => first);
  registerPaintDrawKindLoader(kind.id, load);
  registerPaintDrawKindLoader('other', () => other);
  const warming = warmPaintKinds([kind.id, 'other']);
  const off = registerPaintDrawKind({ id: kind.id });
  finishFirst(kind);
  await new Promise((resolve) => setTimeout(resolve, 0));
  off();
  finishOther({ id: 'other' });
  await warming;
  expect(load).toHaveBeenCalledTimes(2);
  expect(getPaintDrawKind(kind.id)).toBe(kind);
});

it('warms a kind registered directly while its loader still hangs', async () => {
  registerPaintDrawKindLoader('direct', never);
  const warming = warmPaintKinds(['direct']);
  await Promise.resolve();
  const kind = { id: 'direct' };
  registerPaintDrawKind(kind);
  await warming;
  expect(getPaintDrawKind('direct')).toBe(kind);
}, 500);

it('rejects at the first failure while a sibling hangs, and checks nothing for it afterward', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => error.mockRestore());
  const has = vi.fn(() => false);
  registerPaintDrawKindLoader('stuck', never, { has });
  registerPaintDrawKindLoader('broken', () => Promise.reject(new Error('offline')));
  await expect(warmPaintKinds(['stuck', 'broken'])).rejects.toThrow('offline');
  has.mockClear();
  registerPaintDrawKindLoader('unrelated', never);
  registerPaintDrawKind({ id: 'unrelated-kind' });
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(has).not.toHaveBeenCalled();
});
