import { describe, expect, it, beforeEach, beforeAll, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { prefLeaves, VERSION_RECORD } from '@weasel-js/prefs';
import { createMemoryAdapter } from '@weasel-js/storage';
import {
  LEGACY_PREFS_KEY,
  PREFS,
  PREFS_PREFIX,
  importLegacyPrefs,
  openDrawPrefs,
  usePref,
} from './prefs';
import { drawToolOptionValues } from './toolOptions';
import { INITIAL_FILL } from './newShapePaint';
import { setToolOption, toolOptionParams } from '@weasel-js/routing';
import { PEN_TOOL_OPTIONS } from '@weasel-js/path-tools';
import { RECT_TOOL_OPTIONS, toolOptionPaint } from '@weasel-js/editing';

// jsdom 26 + Node 26 currently leaves `window.localStorage` returning
// `undefined` from its native getter. Swap in a plain in-memory Storage so
// the hook (and any kit code that reads bare `localStorage`) sees a working
// store. The shim is installed once per file before any hook mounts.
beforeAll(() => {
  if (typeof window !== 'undefined' && !window.localStorage) {
    const store = new Map<string, string>();
    const fakeStorage: Storage = {
      get length() { return store.size; },
      clear: () => store.clear(),
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => { store.delete(k); },
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
    };
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get: () => fakeStorage,
    });
  }
});

describe('PREFS', () => {
  it('stores the surface map under the custom data kind', () => {
    expect(PREFS.children.ui.children.surfaces.kind).toBe('data');
  });
});

describe('openDrawPrefs', () => {
  it('reads a stored leaf by its path', () => {
    const backing = new Map<string, unknown>([[`${PREFS_PREFIX}view.gridDensity`, 40]]);
    const store = openDrawPrefs(createMemoryAdapter(backing));
    expect(store.get('view.grid.spacing')).toBe(40);
    expect(store.get('view.grid.visible')).toBe(false);
  });

  it('reads a stored surface map that is not a map as its default', () => {
    for (const stored of [null, 'x', 3, [1]]) {
      const backing = new Map<string, unknown>([[`${PREFS_PREFIX}ui.surfaces`, stored]]);
      expect(openDrawPrefs(createMemoryAdapter(backing)).get('ui.surfaces')).toEqual({});
    }
    const backing = new Map<string, unknown>([[`${PREFS_PREFIX}ui.surfaces`, { layers: { hidden: true } }]]);
    expect(openDrawPrefs(createMemoryAdapter(backing)).get('ui.surfaces')).toEqual({ layers: { hidden: true } });
  });

  it('carries the old panel map forward as the surface map', async () => {
    const backing = new Map<string, unknown>([[`${PREFS_PREFIX}ui.panels`, { layers: { hidden: true }, history: { collapsed: true } }]]);
    const store = openDrawPrefs(createMemoryAdapter(backing));
    expect(store.get('ui.surfaces')).toEqual({ layers: { hidden: true }, history: { collapsed: true } });
    await store.flush();
    expect(backing.has(`${PREFS_PREFIX}ui.panels`)).toBe(false);
  });

  it("drops the folded path tools palette's hidden flag from the surface map", () => {
    const backing = new Map<string, unknown>([
      [`${PREFS_PREFIX}ui.surfaces`, { pathTools: { hidden: true }, layers: { collapsed: true } }],
      [`${PREFS_PREFIX}${VERSION_RECORD}`, 1],
    ]);
    expect(openDrawPrefs(createMemoryAdapter(backing)).get('ui.surfaces')).toEqual({ layers: { collapsed: true } });
  });

  it('carries the path editing aids into their group and drops the left sidebar width', async () => {
    const backing = new Map<string, unknown>([
      [`${PREFS_PREFIX}view.pathDirection`, true],
      [`${PREFS_PREFIX}view.pathCorners`, false],
      [`${PREFS_PREFIX}ui.leftSidebarWidth`, 80],
      [`${PREFS_PREFIX}${VERSION_RECORD}`, 2],
    ]);
    const store = openDrawPrefs(createMemoryAdapter(backing));
    expect(store.get('view.pathEditing.direction')).toBe(true);
    expect(store.get('view.pathEditing.fillets')).toBe(false);
    expect(store.get('view.pathEditing.comb')).toBe(false);
    await store.flush();
    expect([...backing.keys()].filter((k) => /^weaseldraw\.prefs\/(view\.path(Direction|Comb|Poise|Fillets|Balance|Corners)|ui\.leftSidebarWidth)$/.test(k))).toEqual([]);
  });

  it('carries the path fill rule into the shape tools’ shared option', () => {
    const backing = new Map<string, unknown>([
      [`${PREFS_PREFIX}drawing.pathFillRule`, 'evenodd'],
      [`${PREFS_PREFIX}${VERSION_RECORD}`, 3],
    ]);
    const values = drawToolOptionValues(openDrawPrefs(createMemoryAdapter(backing)));
    expect(toolOptionParams('pen', PEN_TOOL_OPTIONS, values).fillRule).toBe('evenodd');
  });

  it('carries the renamed path tools’ options, the last tool, and Corner shape’s surface to their new names', async () => {
    const backing = new Map<string, unknown>([
      [`${PREFS_PREFIX}tools.smudgeBrush.radiusPx`, 64],
      [`${PREFS_PREFIX}tools.simplifyBrush.tolerance`, 3],
      [`${PREFS_PREFIX}tools.lastTool`, 'puppet'],
      [`${PREFS_PREFIX}ui.surfaces`, { corners: { surface: 'panel' }, layers: { collapsed: true } }],
      [`${PREFS_PREFIX}${VERSION_RECORD}`, 5],
    ]);
    const store = openDrawPrefs(createMemoryAdapter(backing));
    const values = drawToolOptionValues(store);
    expect(values.get('knead').radiusPx).toBe(64);
    expect(values.get('sand').tolerance).toBe(3);
    expect(store.get('tools.lastTool')).toBe('pin');
    expect(store.get('ui.surfaces')).toEqual({ fillets: { surface: 'panel' }, layers: { collapsed: true } });
    await store.flush();
    expect([...backing.keys()].filter((k) => /tools\.(smudgeBrush|simplifyBrush)\./.test(k))).toEqual([]);
  });

  it('keeps a surface map already stored over an old panel map', () => {
    const backing = new Map<string, unknown>([
      [`${PREFS_PREFIX}ui.panels`, { layers: { hidden: true } }],
      [`${PREFS_PREFIX}ui.surfaces`, { path: { surface: 'menu' } }],
    ]);
    expect(openDrawPrefs(createMemoryAdapter(backing)).get('ui.surfaces')).toEqual({ path: { surface: 'menu' } });
  });

  it('carries a v2 blob’s panel map forward as the surface map', () => {
    window.localStorage.setItem(LEGACY_PREFS_KEY, JSON.stringify({ version: 2, ui: { panels: { colors: { hidden: true } } } }));
    const store = openDrawPrefs(createMemoryAdapter());
    importLegacyPrefs(store, window.localStorage);
    expect(store.get('ui.surfaces')).toEqual({ colors: { hidden: true } });
  });

  it('keeps a tool’s own option under its id and a shared one under the shared group', async () => {
    const backing = new Map<string, unknown>();
    const store = openDrawPrefs(createMemoryAdapter(backing));
    const values = drawToolOptionValues(store);
    setToolOption('pen', PEN_TOOL_OPTIONS, values, 'autoCommitOnClose', false);
    setToolOption('rect', RECT_TOOL_OPTIONS, values, 'fill', { kind: 'solid', color: '#123456ff' });
    await store.flush();
    expect(backing.get(`${PREFS_PREFIX}tools.pen.autoCommitOnClose`)).toEqual({ $at: 9, value: false });
    expect(backing.get(`${PREFS_PREFIX}tools.shared.fill`)).toEqual({ $at: 9, value: { kind: 'solid', color: '#123456ff' } });
    expect(toolOptionParams('pen', PEN_TOOL_OPTIONS, values).fill).toEqual({ kind: 'solid', color: '#123456ff' });
  });

  it('defaults every tool option color in the one spelling, draw’s own starting paints included', () => {
    const colors = [...prefLeaves(PREFS)].filter(([path, leaf]) => path.startsWith('tools.') && (leaf.kind === 'paint' || leaf.kind === 'color'));
    expect(colors.map(([path]) => path)).toEqual(expect.arrayContaining(['tools.shared.fill', 'tools.shared.stroke', 'tools.sticky.ink', 'tools.shared.textFill']));
    for (const [path, leaf] of colors) {
      const value = leaf.default as Parameters<typeof toolOptionPaint>[0];
      if (leaf.kind === 'paint') expect(value, path).toEqual(toolOptionPaint(value));
      else expect(value, path).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('draws a new shape in draw’s own starting fill until one is picked', () => {
    const values = drawToolOptionValues(openDrawPrefs(createMemoryAdapter()));
    expect(toolOptionParams('rect', RECT_TOOL_OPTIONS, values).fill).toEqual(INITIAL_FILL);
  });

  it('holds any tool id as the last tool', () => {
    const store = openDrawPrefs(createMemoryAdapter());
    store.set('tools.lastTool', 'pen');
    expect(store.get('tools.lastTool')).toBe('pen');
  });
});

describe('importLegacyPrefs', () => {
  beforeEach(() => window.localStorage.clear());

  it('keeps the legacy key outside the store\'s prefix', () => {
    expect(LEGACY_PREFS_KEY.startsWith(PREFS_PREFIX)).toBe(false);
  });

  it('leaves only leaf records and the version under the prefix after import', async () => {
    window.localStorage.setItem(LEGACY_PREFS_KEY, JSON.stringify({ version: 2, view: { gridDensity: 40 } }));
    const backing = new Map<string, unknown>([[LEGACY_PREFS_KEY, { version: 2 }]]);
    const store = openDrawPrefs(createMemoryAdapter(backing));
    importLegacyPrefs(store, window.localStorage);
    await store.flush();
    const records = [...backing.keys()].filter((k) => k.startsWith(PREFS_PREFIX));
    expect(records.sort()).toEqual([`${PREFS_PREFIX}$version`, `${PREFS_PREFIX}view.grid.spacing`]);
  });

  it('copies every leaf of the v2 blob into the store', () => {
    window.localStorage.setItem(
      LEGACY_PREFS_KEY,
      JSON.stringify({ version: 2, view: { gridDensity: 40, gridVisible: false }, stray: 1 }),
    );
    const store = openDrawPrefs(createMemoryAdapter());
    importLegacyPrefs(store, window.localStorage);
    expect(store.get('view.grid.spacing')).toBe(40);
    expect(store.get('view.grid.visible')).toBe(false);
  });

  it('carries a v2 blob through every migration since, not just the grid', () => {
    window.localStorage.setItem(LEGACY_PREFS_KEY, JSON.stringify({
      version: 2,
      ui: { panels: { layers: { collapsed: true } } },
      view: { symmetry: true, symmetryAxis: 'both', rulersVisible: true, pathDirection: true, pathCorners: false },
    }));
    const store = openDrawPrefs(createMemoryAdapter());
    importLegacyPrefs(store, window.localStorage);
    expect(store.get('ui.surfaces')).toEqual({ layers: { collapsed: true } });
    expect(store.get('view.symmetry.axis')).toBe('both');
    expect(store.get('view.rulers.visible')).toBe(true);
    expect(store.get('view.pathEditing.direction')).toBe(true);
    expect(store.get('view.pathEditing.fillets')).toBe(false);
  });

  it('removes the blob only once the new records are on disk', async () => {
    window.localStorage.setItem(LEGACY_PREFS_KEY, JSON.stringify({ version: 2, view: { gridDensity: 40 } }));
    const backing = new Map<string, unknown>();
    const store = openDrawPrefs(createMemoryAdapter(backing));
    importLegacyPrefs(store, window.localStorage);
    expect(window.localStorage.getItem(LEGACY_PREFS_KEY)).not.toBeNull();
    await waitFor(() => expect(window.localStorage.getItem(LEGACY_PREFS_KEY)).toBeNull());
    expect(backing.get(`${PREFS_PREFIX}view.grid.spacing`)).toEqual({ $at: 9, value: 40 });
  });

  it('leaves the blob in place when the store cannot persist', async () => {
    const blob = JSON.stringify({ version: 2, view: { gridDensity: 40 } });
    window.localStorage.setItem(LEGACY_PREFS_KEY, blob);
    const store = openDrawPrefs(createMemoryAdapter(new Map([[`${PREFS_PREFIX}${VERSION_RECORD}`, 99]])));
    expect(store.writable).toBe(false);
    importLegacyPrefs(store, window.localStorage);
    await store.flush();
    await Promise.resolve();
    expect(window.localStorage.getItem(LEGACY_PREFS_KEY)).toBe(blob);
    expect(store.isSet('view.grid.spacing')).toBe(false);
  });

  it('imports the blob when the page storage is denied at the call and back by the first read', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    window.localStorage.setItem(LEGACY_PREFS_KEY, JSON.stringify({ version: 2, view: { gridDensity: 40 } }));
    const memory = createMemoryAdapter();
    let readable = false;
    const store = openDrawPrefs({
      ...memory,
      listSync: (prefix) => {
        if (!readable) throw new Error('storage away');
        return memory.listSync(prefix);
      },
      list: async (prefix) => memory.listSync(prefix),
    });
    const page = storageAway();
    try {
      importLegacyPrefs(store);
      page.back();
      readable = true;
      await store.read();
      await waitFor(() => expect(store.get('view.grid.spacing')).toBe(40));
    } finally {
      page.restore();
    }
    await store.close();
    warn.mockRestore();
  });

  it('imports the blob when storage that was away at open comes back', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    window.localStorage.setItem(LEGACY_PREFS_KEY, JSON.stringify({ version: 2, view: { gridDensity: 40 } }));
    const backing = new Map<string, unknown>();
    const memory = createMemoryAdapter(backing);
    let away = true;
    const store = openDrawPrefs({
      ...memory,
      listSync: (prefix) => {
        if (away) throw new Error('storage away');
        return memory.listSync(prefix);
      },
      list: async (prefix) => memory.listSync(prefix),
    });
    expect(store.writable).toBe(false);
    importLegacyPrefs(store, window.localStorage);
    expect(store.isSet('view.grid.spacing')).toBe(false);
    away = false;
    await store.read();
    await waitFor(() => expect(window.localStorage.getItem(LEGACY_PREFS_KEY)).toBeNull());
    expect(backing.get(`${PREFS_PREFIX}view.grid.spacing`)).toEqual({ $at: 9, value: 40 });
    await store.close();
    warn.mockRestore();
  });

  it('leaves the blob in place when the new records fail to write', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const blob = JSON.stringify({ version: 2, view: { gridDensity: 40 } });
    window.localStorage.setItem(LEGACY_PREFS_KEY, blob);
    const failing = { ...createMemoryAdapter(), set: () => Promise.reject(new Error('quota')) };
    const store = openDrawPrefs(failing);
    importLegacyPrefs(store, window.localStorage);
    await new Promise((r) => setTimeout(r, 0));
    expect(window.localStorage.getItem(LEGACY_PREFS_KEY)).toBe(blob);
    warn.mockRestore();
  });

  it('neither imports nor removes a blob of another version', async () => {
    const blob = JSON.stringify({ version: 1, view: { gridDensity: 40 } });
    window.localStorage.setItem(LEGACY_PREFS_KEY, blob);
    const store = openDrawPrefs(createMemoryAdapter());
    importLegacyPrefs(store, window.localStorage);
    await store.flush();
    await Promise.resolve();
    expect(store.isSet('view.grid.spacing')).toBe(false);
    expect(window.localStorage.getItem(LEGACY_PREFS_KEY)).toBe(blob);
  });

  it('does not overwrite a leaf the store already holds', () => {
    window.localStorage.setItem(LEGACY_PREFS_KEY, JSON.stringify({ version: 2, view: { gridDensity: 40 } }));
    const store = openDrawPrefs(createMemoryAdapter(new Map([[`${PREFS_PREFIX}view.gridDensity`, 8]])));
    importLegacyPrefs(store, window.localStorage);
    expect(store.get('view.grid.spacing')).toBe(8);
  });

  it('drops a blob it cannot parse, storing nothing', async () => {
    window.localStorage.setItem(LEGACY_PREFS_KEY, '{not json');
    const store = openDrawPrefs(createMemoryAdapter());
    importLegacyPrefs(store, window.localStorage);
    expect(store.unset().size).toBe(prefLeaves(PREFS).size);
    await waitFor(() => expect(window.localStorage.getItem(LEGACY_PREFS_KEY)).toBeNull());
  });
});

describe('draw validators', () => {
  it('reads a non-string last tool as the default', () => {
    const store = openDrawPrefs(createMemoryAdapter(new Map([[`${PREFS_PREFIX}tools.lastTool`, 5]])));
    expect(store.get('tools.lastTool')).toBe('select');
  });
});

describe('usePref', () => {
  it('binds a leaf of the app store', () => {
    const { result } = renderHook(() => usePref('view.grid.snap'));
    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
  });
});

/** Makes the page's `localStorage` getter throw until the returned `back` is called; `restore` puts the getter back. */
function storageAway(): { back: () => void; restore: () => void } {
  const page = window.localStorage;
  const own = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let away = true;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => {
      if (away) throw new DOMException('denied', 'SecurityError');
      return page;
    },
  });
  return {
    back: () => { away = false; },
    restore: () => {
      if (own) Object.defineProperty(globalThis, 'localStorage', own);
      else delete (globalThis as { localStorage?: Storage }).localStorage;
    },
  };
}
