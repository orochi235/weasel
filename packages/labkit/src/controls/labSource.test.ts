import { AUTO, type PrefGroup, type PrefLeaf, sourceIsAtReset } from '@weasel-js/prefs';
import { describe, expect, it, vi } from 'vitest';
import type { ResolvedConfig } from '../config/types';
import { createLabConfigSource, labRowContext, resetCloses } from './labSource';

const resolvedOf = (children: Record<string, unknown>): ResolvedConfig =>
  ({
    group: { name: '', children },
    sections: [],
    renderers: {},
    dialogs: {},
    showIf: new Map(),
  }) as unknown as ResolvedConfig;

describe('createLabConfigSource', () => {
  it('answers a reset question about an overlay-only setting from the overlay schema', () => {
    const over = {
      name: '',
      children: { look: { name: 'Look', children: { tint: { kind: 'number', default: 1 } } } },
    } as unknown as PrefGroup;
    const config = { look: { tint: 5 } };
    const setConfig = vi.fn();
    const source = createLabConfigSource({
      resolved: resolvedOf({}),
      config,
      shown: config,
      setConfig,
      over,
    });
    expect(sourceIsAtReset(source, 'look.tint')).toBe(false);
    source.reset(['look.tint']);
    expect(setConfig).toHaveBeenCalledWith('look.tint', 1);
  });

  it('keeps an unpinned readout unpinned when its group resets', () => {
    const readout = { kind: 'number', default: 0, readout: true, auto: { on: true } };
    const size = { kind: 'number', default: 10 };
    const resolved = resolvedOf({ g: { name: 'G', children: { readout, size } } });
    const config = { g: { readout: 3, size: 4 } };
    const setConfig = vi.fn();
    createLabConfigSource({
      resolved,
      config,
      shown: config,
      setConfig,
      auto: new Set(['g.readout']),
      setRowAuto: () => {},
    }).reset(['g']);
    expect(setConfig.mock.calls).toEqual([['g', { readout: AUTO, size: 10 }]]);
  });

  it('resets the root as one write of the whole config', () => {
    const resolved = resolvedOf({
      a: { kind: 'number', default: 1 },
      b: { kind: 'number', default: 2 },
    });
    const config = { a: 5, b: 6 };
    const setConfig = vi.fn();
    createLabConfigSource({ resolved, config, shown: config, setConfig }).reset(['']);
    expect(setConfig.mock.calls).toEqual([['', { a: 1, b: 2 }]]);
  });

  it("leaves an alias at its target's own path reaching the target's reset and Auto", () => {
    const over = {
      name: '',
      children: { grid: { kind: 'boolean', name: 'Grid', default: true, auto: {} } },
    } as unknown as PrefGroup;
    const resolved = resolvedOf({
      grid: { kind: 'alias', name: '', default: undefined, of: 'grid' },
    });
    const config = { grid: false };
    const setConfig = vi.fn();
    const source = createLabConfigSource({
      resolved,
      config,
      shown: config,
      setConfig,
      auto: new Set(),
      setRowAuto: () => {},
      over,
    });
    expect(source.autoAt('grid')).toBe(false);
    expect(sourceIsAtReset(source, 'grid')).toBe(false);
    source.reset(['grid']);
    expect(setConfig).toHaveBeenCalledWith('grid', true);
  });
});

describe('createLabConfigSource over the resolved schema', () => {
  const over = {
    name: '',
    children: {
      view: {
        name: 'View',
        children: { spacing: { kind: 'number', name: 'Spacing', default: 8, auto: {} } },
      },
    },
  } as unknown as PrefGroup;
  const withOver = { ...resolvedOf({}), over } as ResolvedConfig;
  const input = (setConfig = vi.fn(), auto = new Set<string>()) => ({
    resolved: withOver,
    config: { view: { spacing: 3 } },
    shown: { view: { spacing: 3 } },
    setConfig,
    auto,
    setRowAuto: () => {},
  });

  it("reads, resets and asks about a leaf in the resolved schema's own over when none is passed", () => {
    const setConfig = vi.fn();
    const source = createLabConfigSource(input(setConfig));
    expect(source.over).toBe(over);
    expect(source.valueAt('view.spacing').value).toBe(3);
    expect(source.autoAt('view.spacing')).toBe(false);
    expect(sourceIsAtReset(source, 'view.spacing')).toBe(false);
    source.reset(['view.spacing']);
    expect(setConfig).toHaveBeenCalledWith('view.spacing', 8);
    expect(resetCloses(input(), ['view.spacing'])).toBe(false);
  });

  it('lets an over that is passed win', () => {
    const other = {
      name: '',
      children: { view: { name: 'View', children: { spacing: { kind: 'number', default: 1 } } } },
    } as unknown as PrefGroup;
    const setConfig = vi.fn();
    const source = createLabConfigSource({ ...input(setConfig), over: other });
    expect(source.autoAt('view.spacing')).toBeUndefined();
    source.reset(['view.spacing']);
    expect(setConfig).toHaveBeenCalledWith('view.spacing', 1);
  });
});

describe('createLabConfigSource pinning', () => {
  const italic = {
    kind: 'boolean',
    name: 'Italic',
    default: false,
    auto: {},
    encoding: {
      read: (stored: unknown) => stored === 'italic',
      write: (on: boolean) => (on ? 'italic' : 'normal'),
    },
  };
  const resolved = resolvedOf({ type: { name: 'Type', children: { italic } } });

  it("pins an encoded auto leaf at its value in effect in stored form, as the row's own toggle does", () => {
    const setRowAuto = vi.fn();
    const source = createLabConfigSource({
      resolved,
      config: { type: { italic: AUTO } },
      shown: { type: { italic: 'italic' } },
      setConfig: () => {},
      auto: new Set(['type.italic']),
      setRowAuto,
    });
    expect(source.valueAt('type.italic').value).toBe(true);
    source.setAuto('type.italic', false);
    expect(setRowAuto).toHaveBeenCalledWith('type.italic', false, 'italic');
  });

  it('pins one whose auto value is absent at nothing', () => {
    const setRowAuto = vi.fn();
    createLabConfigSource({
      resolved,
      config: { type: { italic: AUTO } },
      shown: { type: {} },
      setConfig: () => {},
      auto: new Set(['type.italic']),
      setRowAuto,
    }).setAuto('type.italic', false);
    expect(setRowAuto).toHaveBeenCalledWith('type.italic', false, undefined);
  });

  it('unpins a pinned encoded leaf handing its stored value', () => {
    const setRowAuto = vi.fn();
    createLabConfigSource({
      resolved,
      config: { type: { italic: 'italic' } },
      shown: { type: { italic: 'italic' } },
      setConfig: () => {},
      auto: new Set(),
      setRowAuto,
    }).setAuto('type.italic', true);
    expect(setRowAuto).toHaveBeenCalledWith('type.italic', true, 'italic');
  });
});

describe('labRowContext', () => {
  it("hands a custom row's update the values beside its own", () => {
    const pref = { kind: 'number', default: 0 } as unknown as PrefLeaf;
    const resolved = resolvedOf({ group: { name: 'G', children: { width: pref, height: pref } } });
    const config = { group: { width: 1, height: 7 } };
    const setConfig = vi.fn();
    const draft = vi.fn();
    const ctx = labRowContext(
      { resolved, config, shown: config, setConfig },
      'group.width',
      pref,
      { value: 1, changed: true, draft, error: undefined, disabled: false, fields: {} as never },
      undefined,
    );
    const copyHeight = (prev: unknown, siblings?: Record<string, unknown>) =>
      siblings?.height ?? prev;
    ctx.update(copyHeight);
    ctx.drafts?.update(copyHeight);
    expect(setConfig).toHaveBeenCalledWith('group.width', 7);
    expect(draft).toHaveBeenCalledWith(7);
  });
});
