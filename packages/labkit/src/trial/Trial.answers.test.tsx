/**
 * A schema function may answer by something the instrument keeps per trial. Each trial's panel asks for its own
 * answer, and asks again when the instrument's `answers` for that trial move under the same config.
 */
import { act, screen, within } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { createKeyedEmitter } from '@weasel-js/registry';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useLayoutEffect } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from '../lab/Lab';
import { LabContext, type LabContextValue } from '../lab/LabContext';
import { useTrialState } from '../state/useTrialState';

let kept = new Map<string, number>();
const moved = createKeyedEmitter<string>();
const keep = (trialId: string, value: number) => {
  kept.set(trialId, value);
  moved.emit(trialId);
};
const of = (trialId: string | undefined) => kept.get(trialId ?? '') ?? 0;

function Read() {
  const { config } = useTrialState<null, { size: number }>();
  return <output data-testid="hook">{config.size}</output>;
}

const instrument = defineInstrument({
  name: 'Keeps',
  config: f.schema({
    shown: f.number(1).showIf((_c, asker) => of(asker?.trialId) === 0),
    live: f.boolean(true).enableIf((_c, asker) => of(asker?.trialId) === 0),
    size: f
      .number(1)
      .auto((_c, asker) => of(asker?.trialId) + 10)
      .initial(AUTO),
  }),
  answers: { subscribe: moved.subscribe, version: (trialId) => kept.get(trialId) },
  initialState: () => null,
  render: ({ config }) => (
    <>
      <output data-testid="render">{config.size}</output>
      <Read />
    </>
  ),
});

let lab: LabContextValue | null = null;
const mount = (instruments: Parameters<typeof Lab>[0]['instruments'] = [instrument]) =>
  renderSettled(
    <Lab instruments={instruments}>
      <LabContext.Consumer>
        {(value) => {
          lab = value;
          return null;
        }}
      </LabContext.Consumer>
    </Lab>,
    { wrapper: withIcons },
  );
const ids = () => lab?.trials.map((t) => t.id) ?? [];
const trial = (id: string | undefined) =>
  within(document.querySelector<HTMLElement>(`.lk-trial[data-trial-id="${id}"]`) as HTMLElement);

beforeEach(() => {
  kept = new Map();
});

describe('an instrument whose schema answers by more than the config', () => {
  it('has each trial ask for its own answers, and again when they move', async () => {
    await mount();
    await act(async () => lab?.addTrial('Keeps'));
    const [a, b] = ids() as [string, string];
    const before = lab?.trials.map((t) => t.config);
    expect(trial(a).getByLabelText('Shown')).toBeInTheDocument();

    act(() => keep(a, 5));
    expect(trial(a).queryByLabelText('Shown')).toBeNull();
    expect(trial(a).getByLabelText('Live')).toBeDisabled();
    expect(trial(a).getByTestId('render')).toHaveTextContent('15');
    expect(trial(a).getByTestId('hook')).toHaveTextContent('15');

    expect(trial(b).getByLabelText('Shown')).toBeInTheDocument();
    expect(trial(b).getByLabelText('Live')).toBeEnabled();
    expect(trial(b).getByTestId('render')).toHaveTextContent('10');
    expect(trial(b).getByTestId('hook')).toHaveTextContent('10');
    expect(lab?.trials.map((t) => t.config)).toEqual(before);

    act(() => keep(a, 0));
    expect(trial(a).getByLabelText('Shown')).toBeInTheDocument();
  });

  it('hears an answer that moves in the commit that mounts the trial', async () => {
    function Early() {
      const id = ids()[0];
      const { config } = useTrialState();
      useLayoutEffect(() => {
        const at = document.querySelector<HTMLElement>('.lk-trial')?.dataset.trialId;
        if (at && !kept.has(at)) keep(at, 5);
      });
      return <output>{String(id ?? config)}</output>;
    }
    await mount([{ ...instrument, render: () => <Early /> }]);
    expect(screen.queryByLabelText('Shown')).toBeNull();
  });
});
