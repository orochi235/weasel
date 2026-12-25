import { fireEvent, screen, within } from '@testing-library/react';
import { historyKey } from '@weasel-js/gestures';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { type ReactNode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useStore } from 'zustand/react';
import type { CameraView } from '../canvas/CameraInput';
import { usePublishCamera } from '../canvas/cameraRegistry';
import { f } from '../config/builder';
import { icon } from '../icons.gen';
import type { Instrument } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { LabActions } from '../lab/LabActions';
import type { LabContextValue } from '../lab/LabContext';
import { LabContextProvider } from '../lab/LabContextProvider';
import { LabStoreContext } from '../state/context';
import { createLabStore } from '../state/store';
import type { SavedSnapshot, TrialRecord } from '../state/types';
import { TrialChrome } from './TrialChrome';

const Glyph = icon('ui:add');

const stubInstrument: Instrument = {
  name: 'Stub',
  initialState: () => ({}),
  render: () => null,
};

const stubRecord: TrialRecord = {
  id: 'ws-1',
  instrumentName: 'Stub',
  config: {},
  state: {},
  view: { zoom: 1, pan: { x: 0, y: 0 } },
};

type ChromeProps = Parameters<typeof TrialChrome>[0];

/** A store holding the stub trial, as `Trial` would have put it there. Title
 *  and section folds live on the record, so a test that outlives one mount
 *  keeps its own store and hands it to both. */
function makeChromeStore() {
  const store = createLabStore();
  store.getState().addTrial(stubRecord);
  return store;
}

function ChromeHarness({
  children,
  labOverrides,
  instrument = stubInstrument,
  store: storeProp,
  ...props
}: {
  children?: ReactNode;
  labOverrides?: Partial<LabContextValue>;
  store?: ReturnType<typeof createLabStore>;
} & Partial<ChromeProps>) {
  const [ownStore] = useState(makeChromeStore);
  const store = storeProp ?? ownStore;
  const labCtx: LabContextValue = {
    instruments: [instrument],
    trials: [stubRecord],
    addTrial: vi.fn(),
    cloneTrial: vi.fn(),
    closeTrial: vi.fn(),
    resetTrial: vi.fn(),
    reorderTrials: vi.fn(),
    swapTrial: vi.fn(),
    focusedTrialId: stubRecord.id,
    focusTrial: vi.fn(),
    savedSnapshots: [],
    saveSnapshot: vi.fn(),
    loadSnapshot: vi.fn(),
    deleteSnapshot: vi.fn(),
    mode: 'auto',
    setMode: vi.fn(),
    marks: true,
    marksSwitch: true,
    setMarks: vi.fn(),
    holdMarks: () => () => {},
    ...labOverrides,
  };
  return (
    <LabStoreContext.Provider value={{ store }}>
      <LabContextProvider value={labCtx}>
        <LabActions>
          <ChromeFromStore store={store} instrument={instrument} {...props}>
            {children ?? <div data-testid="content">content</div>}
          </ChromeFromStore>
        </LabActions>
      </LabContextProvider>
    </LabStoreContext.Provider>
  );
}

/** Reads the record out of the store the way `Trial` does, so a mutation the
 *  chrome writes comes back to it. */
function ChromeFromStore({
  store,
  children,
  ...props
}: { store: ReturnType<typeof createLabStore>; children: ReactNode } & Partial<ChromeProps> &
  Pick<ChromeProps, 'instrument'>) {
  const record = useStore(store, (s) => s.trials.find((t) => t.id === 'ws-1'));
  if (!record) throw new Error('no stub trial in the store');
  return (
    <TrialChrome trialId="ws-1" record={record} isLastTrial={false} {...props}>
      {children}
    </TrialChrome>
  );
}

describe('<TrialChrome>', () => {
  it('renders children in the content area', async () => {
    await renderSettled(<ChromeHarness />, { wrapper: withIcons });
    expect(screen.getByTestId('content')).toBeInTheDocument();
  });

  it('sends a slider in motion to the setConfig it is given with no draftConfig', async () => {
    const setConfig = vi.fn();
    const sized = {
      ...stubInstrument,
      config: f.schema({ size: f.number(2).range(0, 10) }),
    };
    await renderSettled(<ChromeHarness instrument={sized} writes={{ setConfig }} />, {
      wrapper: withIcons,
    });
    fireEvent.change(screen.getByRole('slider'), { target: { value: '7' } });
    expect(setConfig).toHaveBeenLastCalledWith('size', 7);
  });

  it('renders the built-in trial actions', async () => {
    await renderSettled(<ChromeHarness />, { wrapper: withIcons });
    expect(screen.getByRole('button', { name: 'Close trial' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clone trial' })).toBeInTheDocument();
  });

  it('puts clone, reset and snapshot at the end of the title bar, beside close', async () => {
    const { container } = await renderSettled(<ChromeHarness />, { wrapper: withIcons });
    const titlebar = container.querySelector('.lk-trial__titlebar');
    if (!titlebar) throw new Error('no title bar');
    expect(titlebar).toContainElement(screen.getByRole('button', { name: 'Clone trial' }));
    expect(titlebar).toContainElement(screen.getByRole('button', { name: 'Reset trial' }));
    const labels = [...titlebar.querySelectorAll('button')].map((b) =>
      b.getAttribute('aria-label'),
    );
    expect(labels).toEqual(['Clone trial', 'Reset trial', 'Save snapshot', 'Close trial']);
  });

  it('disables close on the last trial, and says why', async () => {
    await renderSettled(<ChromeHarness isLastTrial />, { wrapper: withIcons });
    const close = screen.getByRole('button', { name: 'Close trial' });
    // Focusable while disabled, so the reason can be read.
    expect(close).toHaveAttribute('aria-disabled', 'true');
    expect(close).toHaveAccessibleDescription('It is the last trial');
  });

  it('omits undo and redo only when the instrument declares undo: false', async () => {
    await renderSettled(<ChromeHarness instrument={{ ...stubInstrument, undo: false }} />, {
      wrapper: withIcons,
    });
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    await renderSettled(
      <ChromeHarness
        instrument={stubInstrument}
        undoBindings={{ canUndo: true, canRedo: false, undo: vi.fn(), redo: vi.fn() }}
      />,
      { wrapper: withIcons },
    );
    expect(screen.getByRole('button', { name: 'Undo' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled();
  });

  it('offers the snapshot loader once a snapshot exists', async () => {
    const snapshot: SavedSnapshot = {
      id: 's1',
      name: 'First',
      trialId: 'ws-1',
      instrumentName: 'Stub',
      config: {},
      state: {},
      savedAt: 1,
    };
    await renderSettled(<ChromeHarness labOverrides={{ savedSnapshots: [snapshot] }} />, {
      wrapper: withIcons,
    });
    expect(screen.getByRole('button', { name: /load snapshot/i })).toBeInTheDocument();
  });

  it('renders a consumer contribution alongside the built-ins', async () => {
    await renderSettled(
      <ChromeHarness chrome={[{ id: 'mine', region: 'status', item: { text: 'ready' } }]} />,
      { wrapper: withIcons },
    );
    expect(screen.getByText('ready')).toBeInTheDocument();
  });

  it('leads the title bar with a contribution that does not set `end`', async () => {
    const { container } = await renderSettled(
      <ChromeHarness
        chrome={[
          {
            id: 'subject',
            region: 'titlebar',
            item: { icon: Glyph, label: 'Pick subject', onActivate: () => {} },
          },
        ]}
      />,
      { wrapper: withIcons },
    );
    const titlebar = container.querySelector('.lk-trial__titlebar');
    if (!titlebar) throw new Error('no title bar');
    const lead = screen.getByRole('button', { name: 'Pick subject' });
    const heading = titlebar.querySelector('.lk-trial__title');
    if (!heading) throw new Error('no title');
    expect(titlebar.querySelector('.lk-trial__titlebar-lead')).toContainElement(lead);
    expect(lead.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('reads the instrument name until a contribution calls setTitle', async () => {
    await renderSettled(
      <ChromeHarness
        chrome={[
          {
            id: 'rename',
            region: 'titlebar',
            item: {
              icon: Glyph,
              label: 'Rename',
              onActivate: (ctx) => ctx.setTitle('Sprocket 7'),
            },
          },
        ]}
      />,
      { wrapper: withIcons },
    );
    expect(screen.getByRole('region', { name: 'Trial Stub' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
    expect(screen.getByText('Sprocket 7')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Trial Sprocket 7' })).toBeInTheDocument();
  });

  it("reads the instrument's title over its name, and returns to it on setTitle(null)", async () => {
    const titled: Instrument = { ...stubInstrument, title: 'Stub / Default' };
    await renderSettled(
      <ChromeHarness
        instrument={titled}
        chrome={[
          {
            id: 'rename',
            region: 'titlebar',
            item: { icon: Glyph, label: 'Rename', onActivate: (ctx) => ctx.setTitle('Sprocket 7') },
          },
          {
            id: 'untitle',
            region: 'titlebar',
            item: { icon: Glyph, label: 'Untitle', onActivate: (ctx) => ctx.setTitle(null) },
          },
        ]}
      />,
      { wrapper: withIcons },
    );
    expect(screen.getByRole('region', { name: 'Trial Stub / Default' })).toBeInTheDocument();
    expect(screen.getByText('Stub / Default')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
    expect(screen.getByRole('region', { name: 'Trial Sprocket 7' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Untitle' }));
    expect(screen.getByRole('region', { name: 'Trial Stub / Default' })).toBeInTheDocument();
  });

  it('Mod+S triggers saveSnapshot', async () => {
    const saveSnapshot = vi.fn();
    await renderSettled(<ChromeHarness labOverrides={{ saveSnapshot }} />, { wrapper: withIcons });
    const region = screen.getByRole('region', { name: /trial/i });
    fireEvent.keyDown(region, { key: 's', ctrlKey: true });
    expect(saveSnapshot).toHaveBeenCalledWith('ws-1', undefined);
  });

  it('saves one snapshot for a held Mod+S, not one per key repeat', async () => {
    const saveSnapshot = vi.fn();
    await renderSettled(<ChromeHarness labOverrides={{ saveSnapshot }} />, { wrapper: withIcons });
    const region = screen.getByRole('region', { name: /trial/i });
    fireEvent.keyDown(region, { key: 's', ctrlKey: true });
    const repeat = fireEvent.keyDown(region, { key: 's', ctrlKey: true, repeat: true });
    expect(saveSnapshot).toHaveBeenCalledTimes(1);
    // Still the trial's chord, so the browser's save dialog does not open mid-hold.
    expect(repeat).toBe(false);
  });

  it('leaves Mod+S to the browser once the snapshot button is suppressed', async () => {
    const saveSnapshot = vi.fn();
    await renderSettled(<ChromeHarness labOverrides={{ saveSnapshot }} suppress={['snapshot']} />, {
      wrapper: withIcons,
    });
    const region = screen.getByRole('region', { name: /trial/i });
    expect(fireEvent.keyDown(region, { key: 's', ctrlKey: true })).toBe(true);
    expect(saveSnapshot).not.toHaveBeenCalled();
  });

  it('answers Mod+Z only where the undo buttons are offered', async () => {
    const undo = vi.fn();
    const bindings = { canUndo: true, canRedo: false, undo, redo: vi.fn() };
    const { unmount } = await renderSettled(
      <ChromeHarness instrument={{ ...stubInstrument, undo: {} }} undoBindings={bindings} />,
      { wrapper: withIcons },
    );
    expect(
      fireEvent.keyDown(screen.getByRole('region', { name: /trial/i }), {
        key: 'z',
        ctrlKey: true,
      }),
    ).toBe(false);
    expect(undo).toHaveBeenCalledTimes(1);
    unmount();

    await renderSettled(
      <ChromeHarness
        instrument={{ ...stubInstrument, undo: {} }}
        undoBindings={bindings}
        suppress={['undo', 'redo']}
      />,
      { wrapper: withIcons },
    );
    expect(
      fireEvent.keyDown(screen.getByRole('region', { name: /trial/i }), {
        key: 'z',
        ctrlKey: true,
      }),
    ).toBe(true);
    expect(undo).toHaveBeenCalledTimes(1);
  });

  it("saves a snapshot on Mod+S typed in a text field, keeping the browser's save dialog shut", async () => {
    const saveSnapshot = vi.fn();
    await renderSettled(
      <ChromeHarness labOverrides={{ saveSnapshot }}>
        <input data-testid="field" type="text" />
      </ChromeHarness>,
      { wrapper: withIcons },
    );
    expect(fireEvent.keyDown(screen.getByTestId('field'), { key: 's', ctrlKey: true })).toBe(false);
    expect(saveSnapshot).toHaveBeenCalledWith('ws-1', undefined);
  });

  it('leaves Mod+Z to a text field, and still answers it from a slider', async () => {
    const undo = vi.fn();
    const bindings = { canUndo: true, canRedo: false, undo, redo: vi.fn() };
    await renderSettled(
      <ChromeHarness instrument={{ ...stubInstrument, undo: {} }} undoBindings={bindings}>
        <input data-testid="field" type="text" />
        <input data-testid="slider" type="range" />
      </ChromeHarness>,
      { wrapper: withIcons },
    );
    expect(fireEvent.keyDown(screen.getByTestId('field'), { key: 'z', ctrlKey: true })).toBe(true);
    expect(undo).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(screen.getByTestId('slider'), { key: 'z', ctrlKey: true })).toBe(
      false,
    );
    expect(undo).toHaveBeenCalledTimes(1);
  });

  it('leaves Mod+Z to a focused widget in the trial that takes it', async () => {
    const undo = vi.fn();
    const own = vi.fn();
    const bindings = { canUndo: true, canRedo: false, undo, redo: vi.fn() };
    await renderSettled(
      <ChromeHarness instrument={{ ...stubInstrument, undo: {} }} undoBindings={bindings}>
        <button
          type="button"
          data-testid="widget"
          onKeyDown={(e) => {
            if (!historyKey(e)) return;
            own();
            e.preventDefault();
          }}
        />
      </ChromeHarness>,
      { wrapper: withIcons },
    );
    expect(fireEvent.keyDown(screen.getByTestId('widget'), { key: 'z', ctrlKey: true })).toBe(
      false,
    );
    expect(own).toHaveBeenCalledTimes(1);
    expect(undo).not.toHaveBeenCalled();
  });

  it('answers Mod+Z with focus outside the trial, and leaves a text field there its own', async () => {
    const undo = vi.fn();
    const bindings = { canUndo: true, canRedo: false, undo, redo: vi.fn() };
    await renderSettled(
      <>
        <input data-testid="outside" type="text" />
        <ChromeHarness instrument={{ ...stubInstrument, undo: {} }} undoBindings={bindings} />
      </>,
      { wrapper: withIcons },
    );
    expect(fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })).toBe(false);
    expect(undo).toHaveBeenCalledTimes(1);
    expect(fireEvent.keyDown(screen.getByTestId('outside'), { key: 'z', ctrlKey: true })).toBe(
      true,
    );
    expect(undo).toHaveBeenCalledTimes(1);
  });
});

describe('chrome regions in a mounted lab', () => {
  async function renderLabWith(instrument: Instrument) {
    return renderSettled(<Lab title="T" instruments={[instrument]} />, { wrapper: withIcons });
  }

  it('puts zoom in the viewport region and not in the toolbar', async () => {
    await renderLabWith({ ...stubInstrument, canvas: { layers: [] }, undo: {} });
    const toolbar = document.querySelector('.lk-trial__toolbar') as HTMLElement;
    const viewport = document.querySelector('.lk-viewport-controls') as HTMLElement;
    expect(within(viewport).getByRole('button', { name: 'Zoom in' })).toBeInTheDocument();
    expect(within(toolbar).queryByRole('button', { name: 'Zoom in' })).toBeNull();
  });

  it('renders no undo group for an instrument that declares undo: false', async () => {
    await renderLabWith({ ...stubInstrument, canvas: { layers: [] }, undo: false });
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('renders no viewport region for an instrument with no canvas', async () => {
    await renderLabWith(stubInstrument);
    expect(document.querySelector('.lk-viewport-controls')).toBeNull();
  });

  describe('zoom controls and the scale bar follow the camera the trial reports, not what it declares', () => {
    const cameraOf = (extra: Partial<CameraView> = {}): CameraView => ({
      get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }),
      set: () => {},
      zoomRange: () => ({ min: 0.1, max: 32 }),
      zoomOf: () => 1,
      ...extra,
    });
    const publishing = (camera: CameraView): Instrument => {
      function Published() {
        usePublishCamera(camera);
        return null;
      }
      return { ...stubInstrument, render: () => <Published /> };
    };
    const zoomIn = () => {
      const viewport = document.querySelector('.lk-viewport-controls');
      return viewport
        ? within(viewport as HTMLElement).queryByRole('button', { name: 'Zoom in' })
        : null;
    };
    const scaleBar = () => document.querySelector('.lk-scale-bar');

    it('gives a render-only instrument publishing a 2D camera the controls and a scale bar', async () => {
      await renderLabWith(publishing(cameraOf()));
      expect(zoomIn()).toBeInTheDocument();
      expect(scaleBar()).toBeInTheDocument();
    });

    it('gives a render-only instrument publishing a camera whose zoom is no world scale the controls alone', async () => {
      await renderLabWith(publishing(cameraOf({ zoomIsWorldScale: false })));
      expect(zoomIn()).toBeInTheDocument();
      expect(scaleBar()).toBeNull();
    });

    it('gives a declared orbit the controls and no scale bar', async () => {
      await renderLabWith({
        ...stubInstrument,
        orbit: { initialView: { distance: 20 } },
      } as Instrument);
      expect(zoomIn()).toBeInTheDocument();
      expect(scaleBar()).toBeNull();
    });

    it('gives an instrument with no camera neither', async () => {
      await renderLabWith(stubInstrument);
      expect(zoomIn()).toBeNull();
      expect(scaleBar()).toBeNull();
    });
  });
});

describe('<TrialChrome> — state that outlives a mount', () => {
  const renameChrome: ChromeProps['chrome'] = [
    {
      id: 'rename',
      region: 'titlebar',
      item: {
        icon: Glyph,
        label: 'Rename',
        onActivate: (ctx) => ctx.setTitle('Sprocket 7'),
      },
    },
  ];

  const sectionChrome: ChromeProps['chrome'] = [
    {
      id: 'notes',
      region: 'sidebar',
      item: { title: 'Notes', body: <p data-testid="notes-body">notes</p> },
    },
  ];

  it('keeps a title across a remount', async () => {
    const store = makeChromeStore();
    const first = await renderSettled(<ChromeHarness store={store} chrome={renameChrome} />, {
      wrapper: withIcons,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
    first.unmount();

    await renderSettled(<ChromeHarness store={store} chrome={renameChrome} />, {
      wrapper: withIcons,
    });
    expect(screen.getByRole('region', { name: 'Trial Sprocket 7' })).toBeInTheDocument();
  });

  it('keeps a folded sidebar section across a remount', async () => {
    const store = makeChromeStore();
    const first = await renderSettled(<ChromeHarness store={store} chrome={sectionChrome} />, {
      wrapper: withIcons,
    });
    expect(screen.getByTestId('notes-body')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Notes' }));
    expect(screen.queryByTestId('notes-body')).toBeNull();
    first.unmount();

    await renderSettled(<ChromeHarness store={store} chrome={sectionChrome} />, {
      wrapper: withIcons,
    });
    expect(screen.getByRole('button', { name: 'Notes' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('notes-body')).toBeNull();
  });

  it('keeps a folded settings group across a remount', async () => {
    const sectioned: Instrument = {
      ...stubInstrument,
      config: f.schema({ size: f.number(1).section('Shape') }),
    };
    const store = makeChromeStore();
    const first = await renderSettled(<ChromeHarness store={store} instrument={sectioned} />, {
      wrapper: withIcons,
    });
    const twisty = screen.getByRole('button', { name: 'Shape' });
    expect(twisty).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(twisty);
    first.unmount();

    await renderSettled(<ChromeHarness store={store} instrument={sectioned} />, {
      wrapper: withIcons,
    });
    expect(screen.getByRole('button', { name: 'Shape' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('reopens a section that starts collapsed, and keeps it open across a remount', async () => {
    const collapsedChrome: ChromeProps['chrome'] = [
      {
        id: 'notes',
        region: 'sidebar',
        item: {
          title: 'Notes',
          defaultCollapsed: true,
          body: <p data-testid="notes-body">notes</p>,
        },
      },
    ];
    const store = makeChromeStore();
    const first = await renderSettled(<ChromeHarness store={store} chrome={collapsedChrome} />, {
      wrapper: withIcons,
    });
    expect(screen.queryByTestId('notes-body')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Notes' }));
    first.unmount();

    await renderSettled(<ChromeHarness store={store} chrome={collapsedChrome} />, {
      wrapper: withIcons,
    });
    expect(screen.getByTestId('notes-body')).toBeInTheDocument();
  });
});

describe('state undo in a mounted lab', () => {
  const counter: Instrument<{ n: number }> = {
    name: 'Counter',
    initialState: () => ({ n: 0 }),
    undo: { snapshotOn: ['bump'] },
    render: (ctx) => (
      <button
        type="button"
        onClick={() => {
          ctx.emit('bump');
          ctx.setState((s) => ({ n: s.n + 1 }));
        }}
      >
        {`n=${ctx.state.n}`}
      </button>
    ),
  };

  it('undoes and redoes a change through the trial history', async () => {
    await renderSettled(<Lab title="T" instruments={[counter]} />, {
      wrapper: withIcons,
    });
    const undo = screen.getByRole('button', { name: 'Undo' });
    const redo = screen.getByRole('button', { name: 'Redo' });
    expect(undo).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'n=0' }));
    fireEvent.click(screen.getByRole('button', { name: 'n=1' }));
    expect(undo).not.toBeDisabled();
    fireEvent.click(undo);
    expect(screen.getByRole('button', { name: 'n=1' })).toBeInTheDocument();
    fireEvent.click(undo);
    expect(screen.getByRole('button', { name: 'n=0' })).toBeInTheDocument();
    expect(undo).toBeDisabled();
    fireEvent.click(redo);
    fireEvent.click(redo);
    expect(screen.getByRole('button', { name: 'n=2' })).toBeInTheDocument();
    expect(redo).toBeDisabled();
  });
});
