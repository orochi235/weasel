import { AUTO, type PrefGroup, sourceIsAtReset } from '@weasel-js/prefs';
import { describe, expect, it, vi } from 'vitest';
import type { ResolvedConfig } from '../config/types';
import { createLabConfigSource } from './labSource';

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
});
