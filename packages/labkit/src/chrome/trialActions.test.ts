import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { settingsJson } from './trialActions';
import type { TrialChromeContext } from './types';

describe('settingsJson', () => {
  it('copies the value an instrument reported for an auto path, as the Settings panel shows it', () => {
    const ctx = {
      configSchema: resolveConfigSchema(
        f.schema({
          bins: f.number(10).auto(),
          gap: f.number(12).auto(() => 4),
        }),
        [],
      ),
      config: { bins: AUTO, gap: AUTO },
      auto: new Set(['bins', 'gap']),
      reported: new Map<string, unknown>([
        ['bins', 42],
        ['gap', 7],
      ]),
    } as unknown as TrialChromeContext;
    expect(JSON.parse(settingsJson(ctx))).toEqual({ bins: 42, gap: 7 });
  });

  it('copies an auto path nothing has resolved or reported at the default the Settings panel shows', () => {
    const ctx = {
      configSchema: resolveConfigSchema(f.schema({ size: f.number(12).auto() }), []),
      config: { size: AUTO },
      auto: new Set(['size']),
    } as unknown as TrialChromeContext;
    expect(JSON.parse(settingsJson(ctx))).toEqual({ size: 12 });
  });

  it('copies the lab values of the schema the trial is drawn over, and none of another schema’s', () => {
    const over: PrefGroup = {
      name: 'Preferences',
      children: {
        view: {
          name: 'View',
          children: {
            grid: { kind: 'boolean', name: 'Grid', description: '', default: true } as PrefLeaf,
          },
        },
      },
    };
    const ctx = {
      configSchema: resolveConfigSchema(f.schema({ grid: f.alias('view.grid') }, { over }), []),
      config: {},
      auto: new Set(),
      overValues: { view: { grid: false, other: 1 }, audio: { volume: 3 } },
    } as unknown as TrialChromeContext;
    expect(JSON.parse(settingsJson(ctx))).toEqual({ view: { grid: false } });
  });
});
