import { createMemoryAdapter, Lab, type LabContextValue, useLabContext } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { fireEvent, screen } from '@testing-library/react';
import { actSettled, renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { meta, story } from '../story/define';
import { loadNativeModule } from '../story/native';
import { documentInstrument } from './documentInstrument';
import { installResizeObserver } from './labHarness';
import { createCaptureTrials, LoupeTrialsContext } from './loupe/captureContext';
import { StoryGlobalsContext } from './StoryGlobalsContext';

installResizeObserver();

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

const render = vi.fn(({ config, state }: { config: { n: number }; state: { from: number } | null }) => (
  <p>{`n ${config.n} from ${state?.from}`}</p>
));

/** A lab of one story, whose initializer throws below zero, and whenever `broken` says so. */
async function faultyLab(storage = createMemoryAdapter()) {
  const broken = { now: false };
  const [faulty] = loadNativeModule(
    {
      default: meta({ title: 'Test/Faulty' }),
      Faulty: story({
        config: f.schema({ n: f.number(1).range(-9, 9).label('N') }),
        initialState: (config): { from: number } | null => {
          if (broken.now) throw new Error('broken');
          if (config.n < 0) throw new Error(`no state for ${config.n}`);
          return { from: config.n };
        },
        render,
      }),
    },
    'Test/Faulty',
  );
  const entry = { id: 'test-faulty--faulty', title: 'Test/Faulty', name: 'Faulty', exportName: 'Faulty', file: '/faulty.stories.tsx' };
  const instrument = documentInstrument({ entry, loaded: { kind: 'story', story: faulty! }, setup: {} });
  const trials = createCaptureTrials();
  let lab!: LabContextValue;
  function Hold() {
    lab = useLabContext();
    return null;
  }
  const view = await renderSettled(
    <LoupeTrialsContext.Provider value={trials}>
      <StoryGlobalsContext.Provider value={{}}>
        <Lab instruments={[instrument]} storageKey="fault" storage={storage}><Hold /></Lab>
      </StoryGlobalsContext.Provider>
    </LoupeTrialsContext.Provider>,
    { wrapper: withIcons },
  );
  return { broken, view, trials, storage, name: entry.id, lab: () => lab, latest: () => lab.trials.at(-1)! };
}

it('opens a trial whose initializer throws on the fault, which reaches neither the story nor a capture as state', async () => {
  const { lab, latest, name, trials } = await faultyLab();
  render.mockClear();
  await actSettled(() => void lab().addTrial(name, { config: { n: -1 } }));
  expect(screen.getByText('no state for -1')).toBeInTheDocument();
  expect(render.mock.calls.filter(([ctx]) => ctx.config.n === -1)).toEqual([]);
  expect(trials.get(latest().id)?.state).toBeNull();
  // Copied, it says so still.
  await actSettled(() => void lab().cloneTrial(latest().id));
  expect(screen.getAllByText('no state for -1')).toHaveLength(2);
});

it('shows the fault of a reset in a trial already mounted, and the story again after a reset that opens', async () => {
  const { broken, lab, latest } = await faultyLab();
  expect(screen.getByText('n 1 from 1')).toBeInTheDocument();
  broken.now = true;
  await actSettled(() => lab().resetTrial(latest().id));
  expect(screen.getByText('broken')).toBeInTheDocument();
  expect(screen.queryByText(/^n 1/)).toBeNull();
  broken.now = false;
  await actSettled(() => lab().resetTrial(latest().id));
  expect(screen.getByText('n 1 from 1')).toBeInTheDocument();
});

it('runs the initializer again when a knob changes, and when the trial is loaded again', async () => {
  const first = await faultyLab();
  const setN = (n: number) =>
    actSettled(() => void fireEvent.change(screen.getAllByRole('slider', { name: 'N' }).at(-1)!, { target: { value: String(n) } }));
  await actSettled(() => void first.lab().addTrial(first.name, { config: { n: -1 } }));
  await setN(-2);
  expect(screen.getByText('no state for -2')).toBeInTheDocument();
  await setN(4);
  expect(screen.getByText('n 4 from 4')).toBeInTheDocument();

  first.broken.now = true;
  await actSettled(() => first.lab().resetTrial(first.lab().trials[0]!.id));
  expect(screen.getByText('broken')).toBeInTheDocument();
  first.view.unmount();
  await faultyLab(first.storage);
  expect(screen.getByText('n 1 from 1')).toBeInTheDocument();
  expect(screen.queryByText('broken')).toBeNull();
});
