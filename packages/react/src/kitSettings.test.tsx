import { act, render } from '@testing-library/react';
import { useLayoutEffect, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createKitSettingsStore, createStagedKitSettingsStore, type KitSettingPath } from './kitSettings';
import { KitSettingsProvider, useKitSetting, useKitSettings } from './useKitSetting';

interface Demo {
  tree: { typeaheadMs: number; hoverMs: number };
  params: { lab: { textWaitMs: number } };
}

describe('createKitSettingsStore', () => {
  it('reads its own leaf, then its parent\'s, then nothing', () => {
    const parent = createKitSettingsStore<Demo>({ tree: { typeaheadMs: 500, hoverMs: 600 } });
    const child = createKitSettingsStore<Demo>({ tree: { typeaheadMs: 250 }, params: { lab: { textWaitMs: 90 } } }, parent);
    expect(child.get('tree.typeaheadMs')).toBe(250);
    expect(child.get('tree.hoverMs')).toBe(600);
    expect(child.get('params.lab.textWaitMs')).toBe(90);
    expect(parent.get('params.lab.textWaitMs')).toBeUndefined();
  });

  it('notifies on a changed leaf and not on an equal tree', () => {
    const store = createKitSettingsStore<Demo>({ tree: { typeaheadMs: 500 } });
    let calls = 0;
    store.subscribe(() => calls++);
    store.set({ tree: { typeaheadMs: 500 } });
    expect(calls).toBe(0);
    store.set({ tree: { typeaheadMs: 400 } });
    expect(calls).toBe(1);
    store.set({});
    expect(calls).toBe(2);
  });

  it('keeps equal inherited overrides without notifying', () => {
    const parent = createKitSettingsStore<Demo>({ tree: { typeaheadMs: 500 } });
    const child = createKitSettingsStore<Demo>({}, parent);
    let calls = 0;
    child.subscribe(() => calls++);
    child.set({ tree: { typeaheadMs: 500 } });
    expect(calls).toBe(0);
    parent.set({ tree: { typeaheadMs: 600 } });
    expect(child.get('tree.typeaheadMs')).toBe(500);
    child.set({ tree: { typeaheadMs: 600 } });
    calls = 0;
    child.set({});
    expect(calls).toBe(0);
  });

  it('tells no one of staged writes that came back to the published values before the flush', () => {
    const store = createStagedKitSettingsStore<Demo>({ tree: { typeaheadMs: 500 } });
    let calls = 0;
    store.subscribe(() => calls++);
    store.stage({ tree: { typeaheadMs: 400 } });
    store.stage({ tree: { typeaheadMs: 500 } });
    store.flush();
    expect(calls).toBe(0);
    store.stage({ tree: { typeaheadMs: 400 } });
    store.flush();
    expect(calls).toBe(1);
  });

  it('reads the overrides as installed: mutating the object passed changes nothing until it is set again', () => {
    const overrides = { tree: { typeaheadMs: 100 } };
    const store = createKitSettingsStore<Demo>(overrides);
    let calls = 0;
    store.subscribe(() => calls++);
    overrides.tree.typeaheadMs = 200;
    expect(store.get('tree.typeaheadMs')).toBe(100);
    store.set(overrides);
    expect(store.get('tree.typeaheadMs')).toBe(200);
    expect(calls).toBe(1);
  });

  it('reads a non-enumerable field nowhere, as no notice would tell of it', () => {
    const tree = {};
    Object.defineProperty(tree, 'typeaheadMs', { value: 300, enumerable: false });
    const parent = createKitSettingsStore<Demo>({ tree: { typeaheadMs: 500 } });
    const store = createKitSettingsStore<Demo>({ tree } as never, parent);
    expect(store.get('tree.typeaheadMs')).toBe(500);
  });

  it('passes a parent\'s change on to its own listeners, and lets go once it has none', () => {
    const parent = createKitSettingsStore<Demo>({});
    const child = createKitSettingsStore<Demo>({}, parent);
    let calls = 0;
    const off = child.subscribe(() => calls++);
    parent.set({ tree: { hoverMs: 1 } });
    expect(calls).toBe(1);
    off();
    parent.set({ tree: { hoverMs: 2 } });
    expect(calls).toBe(1);
  });

  it('types paths from the tree it holds', () => {
    const ok: KitSettingPath<Demo> = 'params.lab.textWaitMs';
    // @ts-expect-error an area is not a leaf
    const area: KitSettingPath<Demo> = 'tree';
    expect([ok, area]).toHaveLength(2);
  });

  it('types no path for a key holding a dot, at any depth', () => {
    interface Dotted {
      'editor.snap': boolean;
      editor: { grid: boolean; 'snap.size': number };
    }
    const ok: KitSettingPath<Dotted> = 'editor.grid';
    // @ts-expect-error a key holding a dot has no path: it would read as another leaf's
    const top: KitSettingPath<Dotted> = 'editor.snap';
    // @ts-expect-error nor does one deeper down
    const deep: KitSettingPath<Dotted> = 'editor.snap.size';
    expect([ok, top, deep]).toHaveLength(3);
  });

  it('allows overrides only for readable leaves, including optional ones', () => {
    const privateKey = Symbol();
    interface Schema {
      editor?: { size?: number; 1: boolean; [privateKey]: boolean };
    }
    const store = createKitSettingsStore<Schema>({ editor: { size: 2 } });
    expect(store.get('editor.size')).toBe(2);
    if (false) {
      // @ts-expect-error a numeric key has no settings path
      store.set({ editor: { 1: true } });
      // @ts-expect-error a symbol key has no settings path
      store.set({ editor: { [privateKey]: true } });
    }
  });

  it('sets nothing for a key holding a dot, whichever side of the nested leaf it comes', () => {
    interface Dotted {
      'a.b': number;
      'a.c': { d: number };
      a: { b: number; c: { d: number; 'x.y': number } };
    }
    const nested = { a: { b: 2, c: { d: 3, 'x.y': 4 } } };
    const dotted = { 'a.b': 1, 'a.c': { d: 1 } };
    for (const tree of [{ ...nested, ...dotted }, { ...dotted, ...nested }]) {
      // @ts-expect-error a key holding a dot cannot be set, at any depth
      const store = createKitSettingsStore<Dotted>(tree);
      expect(store.get('a.b')).toBe(2);
      expect(store.get('a.c.d')).toBe(3);
      expect(store.get('a.c.x.y' as never)).toBeUndefined();
      let calls = 0;
      store.subscribe(() => calls++);
      store.set({ ...tree, 'a.b': 9 } as never);
      expect(calls).toBe(0);
    }
    // @ts-expect-error nor below an area
    createKitSettingsStore<Dotted>({ a: { c: { 'x.y': 4 } } });
  });
});

// The hooks are typed on the augmented `KitSettings`, which no test should
// augment for the whole program, so paths are cast here.
const at = (path: string) => path as never;

describe('useKitSetting', () => {
  it('is undefined with no provider, and the nearest provider\'s value inside one', () => {
    const seen: unknown[] = [];
    function Probe(): null {
      seen.push(useKitSetting(at('tree.typeaheadMs')));
      return null;
    }
    render(<Probe />);
    render(
      <KitSettingsProvider value={{ tree: { typeaheadMs: 500 } } as never}>
        <KitSettingsProvider value={{ tree: { hoverMs: 1 } } as never}>
          <Probe />
        </KitSettingsProvider>
      </KitSettingsProvider>,
    );
    expect(seen).toEqual([undefined, 500]);
  });

  it('updates readers for a changed snapshot and reuses an equal snapshot', () => {
    const renders = { typeahead: 0, hover: 0 };
    function Typeahead(): null {
      useKitSetting(at('tree.typeaheadMs'));
      renders.typeahead++;
      return null;
    }
    function Hover(): null {
      useKitSetting(at('tree.hoverMs'));
      renders.hover++;
      return null;
    }
    const children = <><Typeahead /><Hover /></>;
    let setMs!: (ms: number) => void;
    function Host(): React.ReactNode {
      const [ms, set] = useState(500);
      setMs = set;
      return (
        <KitSettingsProvider value={{ tree: { typeaheadMs: ms, hoverMs: 600 } } as never}>
          {children}
        </KitSettingsProvider>
      );
    }
    const { rerender } = render(<Host />);
    const before = { ...renders };
    act(() => setMs(250));
    expect(renders.typeahead).toBe(before.typeahead + 1);
    expect(renders.hover).toBe(before.hover + 1);
    rerender(<Host />);
    expect(renders).toEqual({ typeahead: before.typeahead + 1, hover: before.hover + 1 });
  });

  it('hands code outside React the store to read at the moment it needs a value', () => {
    let read!: () => unknown;
    function Probe(): null {
      const store = useKitSettings();
      read = () => store.get(at('tree.hoverMs'));
      return null;
    }
    let setMs!: (ms: number) => void;
    function Host(): React.ReactNode {
      const [ms, set] = useState(600);
      setMs = set;
      return <KitSettingsProvider value={{ tree: { hoverMs: ms } } as never}><Probe /></KitSettingsProvider>;
    }
    render(<Host />);
    expect(read()).toBe(600);
    act(() => setMs(700));
    expect(read()).toBe(700);
  });

  it('shows a descendant\'s layout effect the new value on the update\'s own commit', () => {
    const seen: unknown[] = [];
    function Probe({ ms }: { ms: number }): null {
      const store = useKitSettings();
      const rendered = useKitSetting(at('tree.typeaheadMs'));
      useLayoutEffect(() => {
        seen.push([rendered, store.get(at('tree.typeaheadMs'))]);
      }, [store, ms, rendered]);
      return null;
    }
    let setMs!: (ms: number) => void;
    function Host(): React.ReactNode {
      const [ms, set] = useState(500);
      setMs = set;
      return <KitSettingsProvider value={{ tree: { typeaheadMs: ms } } as never}><Probe ms={ms} /></KitSettingsProvider>;
    }
    render(<Host />);
    act(() => setMs(250));
    expect(seen).toEqual([[500, 500], [250, 250]]);
  });

  it('gives the hook and the store one reading of a settings object mutated between renders', () => {
    const value = { tree: { typeaheadMs: 500 } };
    let store!: ReturnType<typeof useKitSettings>;
    let rendered: unknown;
    function Probe(): null {
      store = useKitSettings();
      rendered = useKitSetting(at('tree.typeaheadMs'));
      return null;
    }
    const tree = () => <KitSettingsProvider value={value as never}><Probe /></KitSettingsProvider>;
    const { rerender } = render(tree());
    let notices = 0;
    store.subscribe(() => notices++);
    value.tree.typeaheadMs = 250;
    rerender(tree());
    expect([rendered, store.get(at('tree.typeaheadMs')), notices]).toEqual([250, 250, 1]);
  });
});
