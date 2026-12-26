import { afterEach, describe, expect, it, vi } from 'vitest';
import { createIconRegistry, IconNamespaceClaimedError } from './registry';
import type { IconTable } from './table';
import type { IconRef } from './names';

const glyph = (body: string) => ({ body, group: 'Test', tags: [] });
const core = (icons: Record<string, string>): IconTable => ({
  namespace: 'core',
  owner: '@weasel-js/core',
  icons: Object.fromEntries(Object.entries(icons).map(([k, b]) => [k, glyph(b)])),
});
const ref = (s: string) => s as IconRef;

describe('createIconRegistry', () => {
  it('reflects every ref, reporting an override and an earlier table as shadowed', () => {
    const r = createIconRegistry(core({ undo: 'u' }));
    r.add(core({ undo: 'u2' }));
    const off = r.override(ref('core:undo'), glyph('mine'), 'app');
    const [entry] = r.reflection.entries();
    expect(entry).toMatchObject({ key: 'core:undo', source: 'app' });
    expect(entry!.value.body).toBe('mine');
    expect(entry!.shadowed.map((s) => [s.value.body, s.source])).toEqual([['u', '@weasel-js/core'], ['u2', '@weasel-js/core']]);
    r.add(core({ undo: 'u3' }));
    expect(r.reflection.get('core:undo')?.body).toBe('mine');
    off();
    expect(r.reflection.get('core:undo')?.body).toBe('u3');
  });

  it('looks a glyph up by qualified name', () => {
    const r = createIconRegistry(core({ undo: '<path d="u"/>' }));
    expect(r.get('core:undo')?.body).toBe('<path d="u"/>');
    expect(r.get('core:redo')).toBeUndefined();
    expect(r.get('undo')).toBeUndefined();
  });

  it('merges a second table with the same namespace and owner', () => {
    const r = createIconRegistry(core({ undo: 'u' }));
    r.add(core({ undo: 'u', redo: 'r' }));
    expect(r.get('core:redo')?.body).toBe('r');
    expect(r.entries().every((e) => !e.overridden)).toBe(true);
  });

  it('refuses a table claiming a namespace another owner holds', () => {
    const r = createIconRegistry(core({ undo: 'u' }));
    const rival: IconTable = { namespace: 'core', owner: '@acme/core', icons: { undo: glyph('x') } };
    expect(() => r.add(rival)).toThrow(IconNamespaceClaimedError);
    expect(r.get('core:undo')?.body).toBe('u');
  });

  it('releases a table, freeing its namespace', () => {
    const r = createIconRegistry();
    const release = r.add(core({ undo: 'u' }));
    release();
    expect(r.get('core:undo')).toBeUndefined();
    expect(r.owner('core')).toBeUndefined();
  });

  it('refuses an override whose glyph is not a glyph, as add does', () => {
    const r = createIconRegistry(core({ undo: 'u' }));
    expect(() => r.override(ref('core:undo'), { body: 5 } as never)).toThrow(TypeError);
    expect(() => r.override(ref('core:undo'), { body: 'b', group: 'G' } as never)).toThrow(TypeError);
    expect(r.get('core:undo')?.body).toBe('u');
    expect(r.entries()[0]?.overridden).toBe(false);
  });

  it('refuses an override whose ref a saved value could not read back, as add does', () => {
    const r = createIconRegistry(core({ undo: 'u' }));
    for (const bad of ['plus', 'ui:pl us', ':x', 'ui:', 'a:b:c']) {
      expect(() => r.override(ref(bad), glyph('g'))).toThrow(TypeError);
    }
    expect(r.entries().map((e) => e.ref)).toEqual(['core:undo']);
  });

  it('overrides one icon explicitly, and releasing the override uncovers the original', () => {
    const r = createIconRegistry(core({ undo: 'u' }));
    const release = r.override(ref('core:undo'), glyph('mine'), 'app');
    expect(r.get('core:undo')?.body).toBe('mine');
    expect(r.entries().find((e) => e.ref === 'core:undo')?.overridden).toBe(true);
    release();
    expect(r.get('core:undo')?.body).toBe('u');
  });

  it('refuses a batch holding a glyph that is not a glyph, registering nothing', () => {
    const r = createIconRegistry();
    const bad = (icons: Record<string, unknown>) => ({ namespace: 'ui', owner: '@weasel-js/ui', icons }) as unknown as IconTable;
    for (const g of [null, 'x', [], { group: 'Test', tags: [] }, { body: 'b', tags: [] }, { body: 'b', group: 'Test' }, { body: 'b', group: 'Test', tags: [], fill: 3 }, { body: 'b', group: 'Test', tags: [1, null] }]) {
      expect(() => r.add([core({ undo: 'u' }), bad({ x: g })])).toThrow(TypeError);
    }
    expect(r.entries()).toEqual([]);
    expect(r.owner('core')).toBeUndefined();
  });

  it('refuses a table whose refs a saved value could not read back, registering nothing', () => {
    const r = createIconRegistry();
    for (const [namespace, name] of [['', 'x'], ['ui', 'a:b'], ['u i', 'x'], ['ui', '']]) {
      const table = { namespace, owner: '@weasel-js/ui', icons: { [name!]: glyph('g') } } as IconTable;
      expect(() => r.add([core({ undo: 'u' }), table])).toThrow(TypeError);
    }
    expect(r.entries()).toEqual([]);
  });

  it('refuses a namespace no ref could qualify before the table holds a glyph, claiming nothing', () => {
    const r = createIconRegistry();
    for (const namespace of ['', 'my pack', 'a:b', ' ui']) {
      expect(() => r.add({ namespace, owner: '@acme/pack', icons: {} })).toThrow(TypeError);
      expect(r.owner(namespace)).toBeUndefined();
    }
    expect(r.add({ namespace: 'pack', owner: '@acme/pack', icons: {} })).toBeTypeOf('function');
    expect(r.owner('pack')).toBe('@acme/pack');
  });

  it('keeps a glyph in its place when its table is released and added back in the same tick', async () => {
    const r = createIconRegistry();
    const base = core({ undo: 'u' });
    const off = r.add(base);
    r.add({ namespace: 'ui', owner: '@weasel-js/ui', icons: { layer: glyph('l') } });
    off();
    expect(r.get('core:undo')).toBeUndefined();
    r.add(base);
    expect(r.entries().map((e) => e.ref)).toEqual(['core:undo', 'ui:layer']);
    await Promise.resolve();
    expect(r.entries().map((e) => e.ref)).toEqual(['core:undo', 'ui:layer']);
  });

  it('notifies subscribers and advances its version on change', () => {
    const r = createIconRegistry();
    const listener = vi.fn();
    r.subscribe(listener);
    const v = r.getVersion();
    r.add(core({ undo: 'u' }));
    expect(listener).toHaveBeenCalled();
    expect(r.getVersion()).toBeGreaterThan(v);
  });

  it('returns the same entries array between changes, and a new one after', () => {
    const r = createIconRegistry();
    r.add(core({ undo: 'u' }));
    const first = r.entries();
    expect(r.entries()).toBe(first);
    r.add(core({ redo: 'r' }));
    expect(r.entries()).not.toBe(first);
    expect(r.entries()).toBe(r.entries());
  });

  it('changes nothing when a table is released a second time', () => {
    const r = createIconRegistry();
    const release = r.add(core({ undo: 'u' }));
    release();
    const v = r.getVersion();
    const entries = r.entries();
    release();
    expect(r.getVersion()).toBe(v);
    expect(r.entries()).toBe(entries);
  });
});

describe('merged namespaces and overrides', () => {
  const partial = (icons: string[]) => core(Object.fromEntries(icons.map((n) => [n, n])));

  it.each([
    ['in order', false],
    ['reversed', true],
  ])('leaves nothing behind when two partial tables are released %s', (_l, reversed) => {
    const r = createIconRegistry();
    const a = r.add(partial(['undo']));
    const b = r.add(partial(['redo']));
    (reversed ? [b, a] : [a, b]).forEach((release) => release());
    expect(r.entries()).toEqual([]);
    expect(r.get('core:undo')).toBeUndefined();
    expect(r.get('core:redo')).toBeUndefined();
    expect(r.owner('core')).toBeUndefined();
  });

  it('keeps an override when a same-owner table touching it is added', () => {
    const r = createIconRegistry(core({ undo: 'u' }));
    const release = r.override(ref('core:undo'), glyph('mine'), 'app');
    r.add(core({ undo: 'u2' }));
    expect(r.get('core:undo')?.body).toBe('mine');
    expect(r.entries().find((e) => e.ref === 'core:undo')?.overridden).toBe(true);
    release();
    expect(r.get('core:undo')?.body).toBe('u2');
  });

  it('releasing a table while overridden, then the override, leaves nothing', () => {
    const r = createIconRegistry();
    const table = r.add(core({ undo: 'u' }));
    const release = r.override(ref('core:undo'), glyph('mine'));
    table();
    expect(r.get('core:undo')?.body).toBe('mine');
    release();
    expect(r.get('core:undo')).toBeUndefined();
  });

  it('reports an override as overridden only while a table glyph sits under it', () => {
    const r = createIconRegistry();
    r.override(ref('core:undo'), glyph('mine'), 'app');
    expect(r.entries()[0]!.overridden).toBe(false);
    const table = r.add(core({ undo: 'u' }));
    expect(r.entries()[0]!.overridden).toBe(true);
    table();
    expect(r.entries()[0]!.overridden).toBe(false);
  });

  it('reports an overridden icon under its namespace owner, and an override alone under its source', () => {
    const r = createIconRegistry();
    r.override(ref('core:undo'), glyph('mine'), 'app');
    expect(r.entries()[0]!.owner).toBe('app');
    const table = r.add(core({ redo: 'r' }));
    expect(r.entries().map((e) => e.owner)).toEqual(['@weasel-js/core', '@weasel-js/core']);
    expect(r.entries().map((e) => e.owner)).toEqual(r.entries().map(() => r.owner('core')));
    table();
    expect(r.entries().map((e) => e.owner)).toEqual(['app']);
  });

  it('releasing the override uncovers the table glyph', () => {
    const r = createIconRegistry(core({ undo: 'u' }));
    r.override(ref('core:undo'), glyph('mine'))();
    expect(r.get('core:undo')?.body).toBe('u');
  });

  it('does not report the same glyph from two same-owner tables as overridden', () => {
    const r = createIconRegistry(core({ undo: 'u' }));
    r.add(core({ undo: 'u' }));
    expect(r.entries()).toHaveLength(1);
    expect(r.entries()[0]!.overridden).toBe(false);
  });

  it('registers nothing when one batch holds rival owners of a namespace', () => {
    const r = createIconRegistry();
    const rival: IconTable = { namespace: 'core', owner: '@acme/core', icons: { redo: glyph('x') } };
    expect(() => r.add([core({ undo: 'u' }), rival])).toThrow(IconNamespaceClaimedError);
    expect(r.entries()).toEqual([]);
    expect(r.owner('core')).toBeUndefined();
  });

  it('merges a later table over a glyph silently, and warns when two overrides claim one glyph', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const r = createIconRegistry(core({ undo: 'u' }));
    r.add(core({ undo: 'u2' }));
    r.override(ref('core:undo'), glyph('a'), 'app');
    expect(warn).not.toHaveBeenCalled();
    r.override(ref('core:undo'), glyph('b'), 'plugin');
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]![0]).toMatch(/"plugin" registered "core:undo" over "app"/);
    warn.mockRestore();
  });
});

describe('variants', () => {
  afterEach(() => vi.restoreAllMocks());

  it('loads a variant once and adds its tables', async () => {
    const r = createIconRegistry();
    const loader = vi.fn(async () => ({ default: [core({ undo: 'u' })] }));
    r.provideVariants({ all: loader });
    expect(r.variantState('all')).toBe('idle');
    await Promise.all([r.loadVariant('all'), r.loadVariant('all')]);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(r.variantState('all')).toBe('loaded');
    expect(r.get('core:undo')).toBeDefined();
  });

  it('reports an unknown variant without throwing', async () => {
    const r = createIconRegistry();
    expect(r.variantState('picker')).toBe('unknown');
    await expect(r.loadVariant('picker')).resolves.toBeUndefined();
  });

  it('marks a rejected loader failed, keeps what it had, and retries on the next call', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = createIconRegistry(core({ undo: 'u' }));
    let fail = true;
    r.provideVariants({
      all: async () => {
        if (fail) throw new Error('offline');
        return { default: [core({ redo: 'r' })] };
      },
    });
    await r.loadVariant('all');
    expect(r.variantState('all')).toBe('failed');
    expect(r.get('core:undo')).toBeDefined();
    fail = false;
    await r.loadVariant('all');
    expect(r.variantState('all')).toBe('loaded');
    expect(r.get('core:redo')).toBeDefined();
  });

  it('logs why a variant failed in development, and stays quiet in production', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const cause = new Error('offline');
      const r = createIconRegistry();
      r.provideVariants({ all: async () => { throw cause; } });
      await r.loadVariant('all');
      expect(error).toHaveBeenCalledTimes(1);
      expect(error.mock.calls[0]).toContain(cause);
      expect(String(error.mock.calls[0]![0])).toContain('all');

      error.mockClear();
      vi.stubEnv('NODE_ENV', 'production');
      const quiet = createIconRegistry();
      quiet.provideVariants({ all: async () => { throw cause; } });
      await quiet.loadVariant('all');
      expect(quiet.variantState('all')).toBe('failed');
      expect(error).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
      error.mockRestore();
    }
  });

  it('reopens a variant whose loader was replaced while the one it ran failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = createIconRegistry();
    const fixed = vi.fn(async () => ({ default: [core({ redo: 'r' })] }));
    r.provideVariants({ all: async () => { throw new Error('offline'); } });
    const run = r.loadVariant('all');
    r.provideVariants({ all: fixed });
    expect(r.variantState('all')).toBe('loading');
    await run;
    expect(r.variantState('all')).toBe('idle');
    expect(fixed).not.toHaveBeenCalled();
    await r.loadVariant('all');
    expect(r.variantState('all')).toBe('loaded');
  });

  it('drops a variant a replacing set no longer names, with the tables it loaded', async () => {
    const r = createIconRegistry(core({ undo: 'u' }));
    r.provideVariants({ all: async () => ({ default: [core({ redo: 'r' })] }), extra: async () => ({ default: [] }) });
    await r.loadVariant('all');
    expect(r.get('core:redo')).toBeDefined();
    r.provideVariants({ extra: async () => ({ default: [] }) });
    expect(r.variantState('all')).toBe('loaded');
    r.provideVariants({}, { replace: true });
    expect(r.variantState('all')).toBe('unknown');
    expect(r.variantState('extra')).toBe('unknown');
    expect(r.get('core:redo')).toBeUndefined();
    expect(r.get('core:undo')).toBeDefined();
  });

  it('adds nothing from a load in flight when its variant is dropped', async () => {
    const r = createIconRegistry();
    r.provideVariants({ all: async () => ({ default: [core({ redo: 'r' })] }) });
    const run = r.loadVariant('all');
    r.provideVariants({}, { replace: true });
    await run;
    expect(r.variantState('all')).toBe('unknown');
    expect(r.get('core:redo')).toBeUndefined();
  });

  it('never runs the loader of a variant dropped before its load began', async () => {
    const r = createIconRegistry();
    const loader = vi.fn(async () => ({ default: [core({ redo: 'r' })] }));
    r.provideVariants({ all: loader });
    const run = r.loadVariant('all');
    r.provideVariants({}, { replace: true });
    await run;
    expect(loader).not.toHaveBeenCalled();
    expect(r.variantState('all')).toBe('unknown');
  });

  it('lets a listener load a variant the replacement supplied once the old one leaves', async () => {
    const r = createIconRegistry();
    r.provideVariants({ a: async () => ({ default: [core({ undo: 'u' })] }) });
    await r.loadVariant('a');
    const b = vi.fn(async () => ({ default: [core({ redo: 'r' })] }));
    let asked: Promise<void> | undefined;
    const off = r.subscribe(() => {
      if (!asked && r.variantState('a') === 'unknown') asked = r.loadVariant('b');
    });
    r.provideVariants({ b }, { replace: true });
    await asked;
    off();
    expect(b).toHaveBeenCalledTimes(1);
    expect(r.variantState('b')).toBe('loaded');
    expect(r.get('core:redo')).toBeDefined();
    expect(r.get('core:undo')).toBeUndefined();
  });

  it('leaves only the nested set when a listener replaces the variants during a replacement', async () => {
    const r = createIconRegistry();
    r.provideVariants({ all: async () => ({ default: [core({ undo: 'u' })] }) });
    await r.loadVariant('all');
    let once = false;
    const off = r.subscribe(() => {
      if (once || r.get('core:undo')) return;
      once = true;
      r.provideVariants({ full: async () => ({ default: [] }) }, { replace: true });
    });
    r.provideVariants({ compact: async () => ({ default: [] }) }, { replace: true });
    off();
    expect(r.variantState('compact')).toBe('unknown');
    expect(r.variantState('full')).toBe('idle');
    expect(r.variantState('all')).toBe('unknown');
  });

  it('announces a replacement dropping two loaded variants once, with neither one\'s tables left', async () => {
    const r = createIconRegistry();
    r.provideVariants({ a: async () => ({ default: [core({ undo: 'u' })] }), b: async () => ({ default: [core({ redo: 'r' })] }) });
    await Promise.all([r.loadVariant('a'), r.loadVariant('b')]);
    const listener = vi.fn(() => {
      expect(r.get('core:undo')).toBeUndefined();
      expect(r.get('core:redo')).toBeUndefined();
    });
    r.subscribe(listener);
    r.provideVariants({}, { replace: true });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(r.entries()).toEqual([]);
  });

  it('releases what a load added when a listener drops its variant during the notice the add sends', async () => {
    const r = createIconRegistry();
    r.provideVariants({ all: async () => ({ default: [core({ redo: 'r' })] }) });
    const off = r.subscribe(() => {
      if (r.get('core:redo')) r.provideVariants({}, { replace: true });
    });
    await r.loadVariant('all');
    off();
    expect(r.variantState('all')).toBe('unknown');
    expect(r.get('core:redo')).toBeUndefined();
  });

  it('announces a load\'s glyphs, their owner and its loaded state in one notice', async () => {
    const r = createIconRegistry();
    r.provideVariants({ all: async () => ({ default: [core({ redo: 'r' })] }) });
    const seen: [boolean, string | undefined, string][] = [];
    const off = r.subscribe(() => seen.push([r.get(ref('core:redo')) !== undefined, r.owner('core'), r.variantState('all')]));
    await r.loadVariant('all');
    off();
    expect(seen).toEqual([[false, undefined, 'loading'], [true, '@weasel-js/core', 'loaded']]);
  });

  it('frees a loaded variant\'s namespace for another owner within the notice its load sends', async () => {
    const r = createIconRegistry();
    r.provideVariants({ all: async () => ({ default: [core({ redo: 'r' })] }) });
    const rival: IconTable = { namespace: 'core', owner: '@acme/core', icons: { undo: glyph('x') } };
    let added = false;
    const off = r.subscribe(() => {
      if (added || !r.get(ref('core:redo'))) return;
      added = true;
      r.provideVariants({}, { replace: true });
      expect(r.variantState('all')).toBe('unknown');
      expect(r.get(ref('core:redo'))).toBeUndefined();
      r.add(rival);
    });
    await r.loadVariant('all');
    off();
    expect(added).toBe(true);
    expect(r.owner('core')).toBe('@acme/core');
    expect(r.get(ref('core:undo'))?.body).toBe('x');
    expect(r.variantState('all')).toBe('unknown');
  });

  it('marks a loader that throws synchronously failed, not stuck loading', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = createIconRegistry();
    r.provideVariants({
      all: () => {
        throw new Error('sync');
      },
    });
    await r.loadVariant('all');
    expect(r.variantState('all')).toBe('failed');
  });

  it('loads a variant once when a listener asks for it again during the loading notice', async () => {
    const r = createIconRegistry();
    const loader = vi.fn(async () => ({ default: [core({ undo: 'u' })] }));
    r.provideVariants({ all: loader });
    const off = r.subscribe(() => void r.loadVariant('all'));
    await r.loadVariant('all');
    off();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(r.variantState('all')).toBe('loaded');
    expect(r.entries()).toHaveLength(1);
  });
});
