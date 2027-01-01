import { describe, expect, it, vi } from 'vitest';
import { actionSettingsParams, readActionSettings } from './actionSettings';
import type { Action } from './action';

describe('readActionSettings', () => {
  it('shows no values for a read that throws, warning once per action', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broke = new Error('read broke');
    const action: Action = {
      id: 'broken-settings',
      label: 'Broken',
      settings: { schema: { name: 'Style', fields: [] } as never, read: () => { throw broke; } },
    };
    const failed = readActionSettings(action, undefined)!;
    expect(failed).toEqual({ values: {} });
    failed.values.width = 3;
    expect(readActionSettings(action, undefined)).toEqual({ values: {} });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('settings.read() for action "broken-settings" threw'), broke);
    warn.mockRestore();
  });
});

describe('actionSettingsParams', () => {
  it('nests a grouped field by default, as read gives its values', () => {
    const settings = { schema: { name: 'Style', fields: [] } as never, read: () => ({ values: {} }) };
    expect(actionSettingsParams(settings, 'stroke.width', 2)).toEqual({ stroke: { width: 2 } });
    expect(actionSettingsParams(settings, 'opacity', 1)).toEqual({ opacity: 1 });
  });

  it('merges a nested field into the params the entry carries, keeping its siblings', () => {
    const settings = { schema: { name: 'Style', fields: [] } as never, read: () => ({ values: {} }) };
    const base = { stroke: { cap: 'round', width: 2 }, mode: 'outline' };
    expect(actionSettingsParams(settings, 'stroke.width', 3, base)).toEqual({ stroke: { cap: 'round', width: 3 }, mode: 'outline' });
    expect(base.stroke.width).toBe(2);
  });

  it('replaces the edited value whole, so a removed map entry or another variant leaves nothing of the old', () => {
    const settings = { schema: { name: 'Style', fields: [] } as never, read: () => ({ values: {} }) };
    const base = { sizes: { a: 1, b: 2 }, look: { cap: 'round', fill: { type: 'linear', angle: 90 } } };
    expect(actionSettingsParams(settings, 'sizes', { a: 1 }, base)).toEqual({ ...base, sizes: { a: 1 } });
    const copy = { ...settings, params: () => ({ sizes: { a: 1 } }) };
    expect(actionSettingsParams(copy, 'other', { a: 1 }, base)).toEqual({ ...base, sizes: { a: 1 } });
    const transform = { ...settings, params: () => ({ look: { fill: { type: 'radial' } } }) };
    expect(actionSettingsParams(transform, 'look.fill', { type: 'circle' }, base))
      .toEqual({ ...base, look: { cap: 'round', fill: { type: 'radial' } } });
    expect(actionSettingsParams(settings, 'look.fill', { type: 'radial' }, base))
      .toEqual({ ...base, look: { cap: 'round', fill: { type: 'radial' } } });
  });
});
