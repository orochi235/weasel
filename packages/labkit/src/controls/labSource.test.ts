import { AUTO, type PrefGroup, type PrefLeaf, sourceIsAtReset } from '@weasel-js/prefs';
import { describe, expect, it, vi } from 'vitest';
import type { ResolvedConfig } from '../config/types';
import { createLabConfigSource, labRowContext } from './labSource';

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
