import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { settingsJson, trialActions } from './trialActions';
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

  it.each<[string, Record<string, unknown> | undefined, unknown]>([
    ['an empty over store', {}, undefined],
    ['no over store', undefined, undefined],
    ['another leaf stored', { view: { other: 1 } }, 1],
  ])(
    'copies an aliased leaf the lab holds nothing for at its default, with %s',
    (_, overValues, other) => {
      const over: PrefGroup = {
        name: 'Preferences',
        children: {
          view: {
            name: 'View',
            children: {
              grid: { kind: 'boolean', name: 'Grid', description: '', default: true } as PrefLeaf,
              other: { kind: 'number', name: 'Other', description: '', default: 0 } as PrefLeaf,
            },
          },
        },
      };
      const ctx = {
        configSchema: resolveConfigSchema(f.schema({ grid: f.alias('view.grid') }, { over }), []),
        config: {},
        auto: new Set(),
        overValues,
      } as unknown as TrialChromeContext;
      const copied = JSON.parse(settingsJson(ctx)) as { view: Record<string, unknown> };
      expect(copied.view.grid).toBe(true);
      expect(copied.view.other).toBe(other);
    },
  );
});

describe('Copy settings as JSON', () => {
  afterEach(() => vi.unstubAllGlobals());

  const base = {
    savedSnapshots: [],
    canExpand: false,
    isLastTrial: false,
    auto: new Set<string>(),
  };

  /** Presses the title bar's Copy settings button, mounted from its contribution, once its copy has settled. */
  async function pressCopy(ctx: TrialChromeContext): Promise<void> {
    const copy = trialActions(ctx).find((c) => c.id === 'copy-settings');
    if (!copy?.render) throw new Error('no copy-settings contribution');
    renderWithIcons(copy.render(ctx) as ReactElement);
    const button = screen.getByRole('button', { name: /Copy settings as JSON/ });
    await act(async () => fireEvent.click(button));
  }

  it('copies the settings as JSON', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await pressCopy({
      ...base,
      configSchema: resolveConfigSchema(f.schema({ bins: f.number(20) }), []),
      config: { bins: 40 },
    } as unknown as TrialChromeContext);
    expect(writeText).toHaveBeenCalledWith('{\n  "bins": 40\n}');
  });

  it('copies what the trial runs with: an auto value resolved, an endless one as "Infinity", a cleared one as null', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await pressCopy({
      ...base,
      configSchema: resolveConfigSchema(
        f.schema({
          width: f.number(240),
          gap: f.number(12).auto((c) => (c.width as number) / 24),
          limit: f.number(10).range(0, 100).endless(),
          floor: f.number(0).range(-100, 100).endless(undefined, 'min'),
          cap: f.number().clearable(),
        }),
        [],
      ),
      config: { width: 240, gap: 12, limit: Infinity, floor: -Infinity, cap: undefined },
      auto: new Set(['gap']),
    } as unknown as TrialChromeContext);
    const copied = JSON.parse((writeText.mock.calls[0] as unknown as [string])[0]);
    expect(copied).toEqual({
      width: 240,
      gap: 10,
      limit: 'Infinity',
      floor: '-Infinity',
      cap: null,
    });
  });

  it('reads the latest press’s outcome when an earlier write fails after it', async () => {
    const pending: { resolve: () => void; reject: (e: Error) => void }[] = [];
    const writeText = vi.fn(
      () => new Promise<void>((resolve, reject) => pending.push({ resolve, reject })),
    );
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await pressCopy({
      ...base,
      configSchema: resolveConfigSchema(f.schema({ bins: f.number(20) }), []),
      config: { bins: 40 },
    } as unknown as TrialChromeContext);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Copy settings/ })));
    expect(pending).toHaveLength(2);
    await act(async () => pending[1]?.resolve());
    await act(async () => pending[0]?.reject(new Error('refused')));
    expect(screen.getByRole('button', { name: /Copy settings as JSON/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy failed' })).toBeNull();
  });

  it('says the copy failed on a page with no clipboard', async () => {
    vi.stubGlobal('navigator', {});
    await pressCopy({
      ...base,
      configSchema: resolveConfigSchema(f.schema({ bins: f.number(20) }), []),
      config: { bins: 40 },
    } as unknown as TrialChromeContext);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Copy failed' })).toBeVisible());
  });
});
