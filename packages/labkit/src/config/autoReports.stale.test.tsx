import { act, render, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { settingsJson } from '../chrome/trialActions';
import type { TrialChromeContext } from '../chrome/types';
import { ControlPanel } from '../controls/ControlPanel';
import { defineInstrument } from '../instrument/defineInstrument';
import type { Instrument } from '../instrument/types';
import type { TrialRecord } from '../state/types';
import { useTrialConfig } from '../trial/useTrialConfig';
import { withAutoReports } from './autoReports';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';

// `count` was auto in an older schema, and a saved trial still marks it; this schema keeps it pinned.
const config = f.schema({ count: f.number(3).range(1, 20) });
const resolved = resolveConfigSchema(config, []);
const stale = new Set(['count']);
const stored = { count: 4 };
const reported = new Map([['count', 9]]);

describe('a report for a path marked auto that the schema keeps pinned', () => {
  it('is not laid over the stored value', () => {
    expect(withAutoReports(stored, reported, stale, resolved)).toBe(stored);
  });

  it('is neither held nor run by the trial’s config, nor by its as-run reader', () => {
    const instrument = defineInstrument({
      name: 'Counted',
      config,
      initialState: () => ({}),
      render: () => null,
    });
    const record = { id: 't1', config: stored, auto: ['count'] } as unknown as TrialRecord;
    const { result } = renderHook(() => useTrialConfig(instrument as Instrument, record));
    act(() => result.current.reportAuto('count', 9));
    expect(result.current.reports.size).toBe(0);
    expect(result.current.marked.config).toEqual({ count: 4 });
    expect(result.current.marked.asRun({ count: 5 })).toEqual({ count: 5 });
  });

  it('is not what the panel shows', () => {
    const { container } = render(
      <ControlPanel
        schema={resolved}
        config={stored}
        auto={stale}
        reported={reported}
        setConfig={() => {}}
      />,
    );
    expect(container.querySelector('input[type=range]')).toHaveValue('4');
  });

  it('is not what Copy settings copies', () => {
    const ctx = {
      configSchema: resolved,
      config: stored,
      auto: stale,
      reported,
    } as unknown as TrialChromeContext;
    expect(JSON.parse(settingsJson(ctx))).toEqual({ count: 4 });
  });
});
