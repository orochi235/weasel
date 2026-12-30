import { defaultConfigOf, Lab, TrialIdContext } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { act, fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { describe, expect, it, vi } from 'vitest';
import { meta, story } from '../story/define';
import { loadNativeModule } from '../story/native';
import { documentInstrument } from './documentInstrument';
import { installResizeObserver } from './labHarness';
import { StoryGlobalsContext } from './StoryGlobalsContext';
import { createTrialFrames, TrialFramesContext } from './trialFrames';
import { StoryTrial } from './StoryTrial';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

installResizeObserver();

vi.mock('../frame/a11y', () => ({
  auditElement: () => ({ ok: true, report: { violations: [], incomplete: [], passes: 0, inapplicable: 0 } }),
}));

function renderAuditedTrial(children: React.ReactNode) {
  const frames = createTrialFrames();
  renderWithIcons(
    <TrialFramesContext.Provider value={frames}>
      <TrialIdContext.Provider value="audited">{children}</TrialIdContext.Provider>
    </TrialFramesContext.Provider>,
  );
  return () => frames.get('audited').audit!();
}

const [counter] = loadNativeModule(
  {
    default: meta({ title: 'Test/Counter' }),
    Counter: story({
      config: f.schema({ label: f.string('clicks') }),
      initialState: (config): { n: number } | null => ({ n: config.label.length }),
      render: ({ config, state, setState, setConfig, globals }) => (
        <>
          <button type="button" onClick={() => setState({ n: (state?.n ?? 0) + 1 })}>
            {config.label}: {state?.n ?? "empty"}
          </button>
          <button type="button" onClick={() => setState(null)}>clear</button>
          <button type="button" onClick={() => setConfig('label', 'taps')}>
            rename
          </button>
          <button type="button" onClick={() => setConfig('$globals.mode', 'dark')}>
            pin
          </button>
          <button type="button" onClick={() => setConfig('', { label: 'fresh', $globals: { mode: 'dark' } })}>
            reset
          </button>
          <output>{String(globals.mode)}</output>
        </>
      ),
    }),
  },
  'Test/Counter',
);

/** The trial's half: config and state as the lab would hold them, with `setConfig` on a top-level path. */
function Harness({ initial = null }: { initial?: unknown }) {
  const [config, setConfigState] = useState<Record<string, unknown>>({ label: 'clicks', $globals: { mode: 'lab' } });
  const [state, setState] = useState<unknown>(initial);
  const [calls, setCalls] = useState<[string, unknown][]>([]);
  const setConfig = (path: string, value: unknown) => {
    setCalls((prev) => [...prev, [path, value]]);
    setConfigState((prev) => ({ ...prev, [path]: value }));
  };
  return (
    <StoryGlobalsContext.Provider value={{ mode: 'light' }}>
      <StoryTrial
        story={counter!}
        setup={{}}
        ctx={{ config, state, setConfig, setState: (next) => setState(next) }}
      />
      <pre data-testid="setConfig">{JSON.stringify(calls)}</pre>
    </StoryGlobalsContext.Provider>
  );
}

describe('StoryTrial', () => {
  it("seeds a null state from the story's own initial state, then renders from the trial's config and state", async () => {
    renderWithIcons(<Harness />);
    expect((await screen.findByRole('button', { name: 'clicks: 6' })).textContent).toBe('clicks: 6');
    fireEvent.click(screen.getByRole('button', { name: 'clicks: 6' }));
    expect(screen.getByRole('button', { name: 'clicks: 7' })).toBeInTheDocument();
    expect(screen.getByRole('status').textContent).toBe('light');
  });

  it.each([null, { n: 6 }])('preserves a clear after opening with %j', async (initial) => {
    renderWithIcons(<Harness initial={initial} />);
    await screen.findByRole('button', { name: 'clicks: 6' });
    fireEvent.click(screen.getByRole('button', { name: 'clear' }));
    expect(screen.getByRole('button', { name: 'clicks: empty' })).toBeInTheDocument();
  });

  it('reports a provisional initializer failure before rendering the story', async () => {
    const error = new Error('initialization failed');
    const render = vi.fn(() => null);
    const onError = vi.fn();
    const [bad] = loadNativeModule(
      {
        default: meta({ title: 'Test/Bad' }),
        Bad: story({ initialState: () => { throw error; }, render }),
      },
      'Test/Bad',
    );
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      function Trial() {
        const [state, setState] = useState<unknown>(null);
        return <StoryTrial story={bad!} setup={{}} ctx={{ config: {}, state, setConfig: () => {}, setState }} onError={onError} />;
      }
      const audit = renderAuditedTrial(<Trial />);
      expect(screen.getByText(error.message)).toBeInTheDocument();
      expect(onError).toHaveBeenCalledExactlyOnceWith(error);
      expect(render).not.toHaveBeenCalled();
      expect(await audit()).toEqual({ ok: false, message: error.message });
    } finally {
      spy.mockRestore();
    }
  });

  it("writes the story's setConfig through to the trial, except onto the pins the story cannot see", async () => {
    renderWithIcons(<Harness />);
    await screen.findByRole('button', { name: 'clicks: 6' });
    fireEvent.click(screen.getByRole('button', { name: 'rename' }));
    expect(screen.getByRole('button', { name: 'taps: 6' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'pin' }));
    expect(JSON.parse(screen.getByTestId('setConfig').textContent ?? '[]')).toEqual([['label', 'taps']]);
  });

  it("keeps the trial's pins through a story's write of its whole config, in one write", async () => {
    renderWithIcons(<Harness />);
    await screen.findByRole('button', { name: 'clicks: 6' });
    fireEvent.click(screen.getByRole('button', { name: 'reset' }));
    expect(JSON.parse(screen.getByTestId('setConfig').textContent ?? '[]')).toEqual([['', { label: 'fresh', $globals: { mode: 'lab' } }]]);
  });

  it('keeps a render throw inside the boundary, reports it, and retries on the next input', async () => {
    const [bad] = loadNativeModule(
      {
        default: meta({ title: 'Test/Bad' }),
        Bad: story({
          config: f.schema({ ok: f.boolean(false) }),
          render: ({ config }) => {
            if (!config.ok) throw new Error('not yet');
            return <p>fine</p>;
          },
        }),
      },
      'Test/Bad',
    );
    const onError = vi.fn();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Host() {
      const [ok, setOk] = useState(false);
      return (
        <>
          <StoryTrial story={bad!} setup={{}} ctx={{ config: { ok }, state: null, setConfig: () => {}, setState: () => {} }} onError={onError} />
          <button type="button" onClick={() => setOk(true)}>
            fix
          </button>
        </>
      );
    }
    try {
      const audit = renderAuditedTrial(<Host />);
      expect(screen.getByText('not yet')).toBeInTheDocument();
      expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'not yet' }));
      expect(await audit()).toEqual({ ok: false, message: 'not yet' });
      act(() => fireEvent.click(screen.getByRole('button', { name: 'fix' })));
      expect(screen.getByText('fine')).toBeInTheDocument();
      expect(await audit()).toMatchObject({ ok: true });
    } finally {
      spy.mockRestore();
    }
  });

  it("keeps the story's own state through the first press in a lab, which activates the trial", async () => {
    const renders = vi.fn();
    const [local] = loadNativeModule(
      {
        default: meta({ title: 'Test/Local' }),
        // A component declared inside `render` is a new type on each call, so any extra call remounts it.
        Local: story({
          render: () => {
            renders();
            function Toggle() {
              const [on, setOn] = useState(false);
              return (
                <button type="button" onClick={() => setOn(true)}>
                  {on ? 'on' : 'off'}
                </button>
              );
            }
            return <Toggle />;
          },
        }),
      },
      'Test/Local',
    );
    const entry = { id: 'test-local--local', title: 'Test/Local', name: 'Local', exportName: 'Local', file: '/local.stories.tsx' };
    const instrument = documentInstrument({ entry, loaded: { kind: 'story', story: local! }, setup: {} });
    renderWithIcons(
      <StoryGlobalsContext.Provider value={{}}>
        <Lab instruments={[instrument]} />
      </StoryGlobalsContext.Provider>,
    );
    const button = await screen.findByRole('button', { name: 'off' });
    const before = renders.mock.calls.length;
    act(() => {
      fireEvent.pointerDown(button);
      fireEvent.click(button);
    });
    expect(screen.getByRole('button', { name: 'on' })).toBe(button);
    expect(renders.mock.calls.length).toBe(before);
  });

  it("seeds the lab's state from the story's config alone, as the trial does, without the globals pins", () => {
    const seen = vi.fn();
    const [seeded] = loadNativeModule(
      {
        default: meta({ title: 'Test/Seeded' }),
        Seeded: story({ config: f.schema({ n: f.number(1) }), initialState: (config) => seen(config), render: () => null }),
      },
      'Test/Seeded',
    );
    const entry = { id: 'test-seeded--seeded', title: 'Test/Seeded', name: 'Seeded', exportName: 'Seeded', file: '/seeded.stories.tsx' };
    const globals = { mode: { label: 'Mode', default: 'light', options: [{ value: 'light', label: 'Light' }] } };
    const instrument = documentInstrument({ entry, loaded: { kind: 'story', story: seeded! }, setup: {}, globals });
    expect(instrument.initialState(defaultConfigOf(instrument))).toBeUndefined();
    expect(seen).toHaveBeenCalledWith({ n: 1 });
  });

  it("calls the story's answers as a method of their own object, on mount and unmount", () => {
    class Answers {
      held = new Map<string | null, unknown>();
      subscribe = () => () => {};
      version = () => 0;
      setGlobals(trialId: string | null, globals: unknown) {
        if (globals === undefined) this.held.delete(trialId);
        else this.held.set(trialId, globals);
      }
    }
    const answers = new Answers();
    const ctx = { config: { label: 'clicks' }, state: { n: 1 }, setConfig: () => {}, setState: () => {} };
    const { unmount } = renderWithIcons(
      <StoryGlobalsContext.Provider value={{ mode: 'light' }}>
        <StoryTrial story={{ ...counter!, answers }} setup={{}} ctx={ctx} />
      </StoryGlobalsContext.Provider>,
    );
    expect([...answers.held.values()]).toEqual([{ mode: 'light' }]);
    unmount();
    expect(answers.held.size).toBe(0);
  });

  it("hands the story's answers the globals the story renders under, its own declaration included", () => {
    const held: unknown[] = [];
    const answers = { subscribe: () => () => {}, version: () => 0, setGlobals: (_: string | null, globals: unknown) => void held.push(globals) };
    const ctx = { config: { label: 'clicks' }, state: { n: 1 }, setConfig: () => {}, setState: () => {} };
    renderWithIcons(
      <StoryGlobalsContext.Provider value={{ mode: 'light' }}>
        <StoryTrial story={{ ...counter!, answers, globals: { mode: 'dark' } }} setup={{}} ctx={ctx} />
      </StoryGlobalsContext.Provider>,
    );
    expect(screen.getByRole('status').textContent).toBe('dark');
    expect(held.at(-1)).toEqual({ mode: 'dark' });
  });

  it("writes the story's setState and setConfig to the committed trial, not an abandoned render's", async () => {
    const trial = () => ({ setConfig: vi.fn(), setState: vi.fn() });
    const committed = trial();
    const abandoned = trial();
    const config = { label: 'clicks' };
    const state = { n: 1 };
    renderThenAbandon(committed, abandoned, (fns) => (
      <StoryGlobalsContext.Provider value={{}}>
        <StoryTrial story={counter!} setup={{}} ctx={{ config, state, ...fns }} />
      </StoryGlobalsContext.Provider>
    ));
    fireEvent.click(await screen.findByRole('button', { name: 'clicks: 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'rename' }));
    expect(abandoned.setState).not.toHaveBeenCalled();
    expect(abandoned.setConfig).not.toHaveBeenCalled();
    expect(committed.setState).toHaveBeenCalledWith({ n: 2 });
    expect(committed.setConfig).toHaveBeenCalledWith('label', 'taps');
  });

  it('does not retry a caught render for input a render React threw away', () => {
    const failures = vi.fn();
    const [bad] = loadNativeModule(
      {
        default: meta({ title: 'Test/Bad' }),
        Bad: story({
          config: f.schema({ ok: f.boolean(false) }),
          render: ({ config }) => {
            if (!config.ok) {
              failures();
              throw new Error('not yet');
            }
            return <p>fine</p>;
          },
        }),
      },
      'Test/Bad',
    );
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let bump!: () => void;
    function Trial({ config }: { config: { ok: boolean } }) {
      const [, set] = useState(0);
      bump = () => set((n) => n + 1);
      return <StoryTrial story={bad!} setup={{}} ctx={{ config, state: null, setConfig: () => {}, setState: () => {} }} />;
    }
    try {
      renderThenAbandon({ ok: false }, { ok: true }, (config) => <Trial config={config} />);
      const before = failures.mock.calls.length;
      // A re-render with the committed config, which has not changed.
      act(() => { bump(); });
      expect(failures.mock.calls.length).toBe(before);
    } finally {
      spy.mockRestore();
    }
  });

  it("undoes a drag of a config story's slider in one step, and redoes it", async () => {
    const [sized] = loadNativeModule(
      {
        default: meta({ title: 'Test/Sized' }),
        Sized: story({
          config: f.schema({ size: f.number(10).range(0, 100).label('Size') }),
          render: ({ config }) => <output aria-label="size">{config.size}</output>,
        }),
      },
      'Test/Sized',
    );
    const entry = { id: 'test-sized--sized', title: 'Test/Sized', name: 'Sized', exportName: 'Sized', file: '/sized.stories.tsx' };
    const instrument = documentInstrument({ entry, loaded: { kind: 'story', story: sized! }, setup: {} });
    renderWithIcons(
      <StoryGlobalsContext.Provider value={{}}>
        <Lab instruments={[instrument]} />
      </StoryGlobalsContext.Provider>,
    );
    const slider = await screen.findByRole('slider', { name: 'Size' });
    for (const n of [20, 30, 40]) fireEvent.input(slider, { target: { value: String(n) } });
    fireEvent.change(slider, { target: { value: '40' } });
    expect(screen.getByLabelText('size').textContent).toBe('40');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByLabelText('size').textContent).toBe('10');
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(screen.getByLabelText('size').textContent).toBe('40');
  });
});
