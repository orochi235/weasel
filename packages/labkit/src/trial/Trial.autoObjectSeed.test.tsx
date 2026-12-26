/**
 * Writing one field of an auto object pins the object, and its other fields keep what the trial showed: what the
 * instrument reported, else what the resolver worked out for this trial.
 */
import { act, fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import type { Instrument } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { LabContext, type LabContextValue } from '../lab/LabContext';

let lab: LabContextValue | null = null;
const mount = (instrument: Instrument) =>
  renderSettled(
    <Lab instruments={[instrument]} loupe={false}>
      <LabContext.Consumer>
        {(value) => {
          lab = value;
          return null;
        }}
      </LabContext.Consumer>
    </Lab>,
    { wrapper: withIcons },
  );
const stored = () => (lab?.trials[0]?.config as { at?: unknown } | undefined)?.at;

describe('an edit of one field of an auto object', () => {
  it('keeps the other field at what the instrument reported', async () => {
    const reported = defineInstrument({
      name: 'Reported',
      config: f.schema({
        at: f
          .object({ x: f.number(1), y: f.number(1) })
          .auto()
          .initial(AUTO),
      }),
      initialState: () => ({}),
      render: (ctx) => (
        <>
          <button type="button" onClick={() => ctx.reportAuto('at', { x: 8, y: 9 })}>
            report
          </button>
          <button type="button" onClick={() => ctx.setConfig('at.x', 12)}>
            edit x
          </button>
        </>
      ),
    });
    await mount(reported as Instrument);
    act(() => fireEvent.click(screen.getByText('report')));
    act(() => fireEvent.click(screen.getByText('edit x')));
    expect(stored()).toEqual({ x: 12, y: 9 });
  });

  it('keeps the other field at what the resolver gave this trial through its answers', async () => {
    const asked = defineInstrument({
      name: 'Asked',
      config: f.schema({
        at: f
          .object({ x: f.number(1), y: f.number(1) })
          .auto((_c, asker) => ({ x: 1, y: asker?.trialId === undefined ? 2 : 9 }))
          .initial(AUTO),
      }),
      answers: { subscribe: () => () => {}, version: () => 0 },
      initialState: () => ({}),
      render: (ctx) => (
        <button type="button" onClick={() => ctx.setConfig('at.x', 12)}>
          edit x
        </button>
      ),
    });
    await mount(asked as Instrument);
    act(() => fireEvent.click(screen.getByText('edit x')));
    expect(stored()).toEqual({ x: 12, y: 9 });
  });
});
