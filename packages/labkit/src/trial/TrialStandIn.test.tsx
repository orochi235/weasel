import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useContext } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { LabContext, type LabContextValue } from '../lab/LabContext';
import { LabContextProvider } from '../lab/LabContextProvider';
import { LabStoreContext } from '../state/context';
import { createLabStore, type LabStore } from '../state/store';
import { Trial } from './Trial';

function renderTrial(id: string, closeTrial: (id: string) => void, others = 1) {
  const store = createLabStore();
  for (let i = 0; i < others; i++) {
    store.getState().addTrial({
      id: `other-${i}`,
      instrumentName: 'Renamed',
      config: {},
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
  }
  store.getState().addTrial({
    id: 'gone',
    instrumentName: 'Renamed',
    config: {},
    state: {},
    view: { zoom: 1, pan: { x: 0, y: 0 } },
  });
  const lab = { instruments: [], trials: [], closeTrial } as unknown as LabContextValue;
  return renderSettled(
    <LabStoreContext.Provider value={{ store }}>
      <LabContextProvider value={lab}>
        <Trial id={id} />
      </LabContextProvider>
    </LabStoreContext.Provider>,
    { wrapper: withIcons },
  );
}

describe('a trial with nothing to mount', () => {
  it('closes a trial whose instrument is gone', async () => {
    const closeTrial = vi.fn();
    await renderTrial('gone', closeTrial);
    expect(screen.getByText('Unknown instrument: Renamed')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close trial' }));
    expect(closeTrial).toHaveBeenCalledWith('gone');
  });

  it("disables Close when the trial whose instrument is gone is the lab's only one", async () => {
    const closeTrial = vi.fn();
    await renderTrial('gone', closeTrial, 0);
    const close = screen.getByRole('button', { name: 'Close trial' });
    expect(close.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(close);
    expect(closeTrial).not.toHaveBeenCalled();
  });

  it('offers no working Close for a trial whose record is gone, since the lab holds nothing to close', async () => {
    const closeTrial = vi.fn();
    await renderTrial('missing', closeTrial);
    const close = screen.getByRole('button', { name: 'Close trial' });
    expect(close.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(close);
    expect(closeTrial).not.toHaveBeenCalled();
  });

  it('is a trial region with its id, named for the trial', async () => {
    await renderTrial('gone', vi.fn());
    const region = screen.getByRole('region', { name: 'Trial Renamed' });
    expect(region.getAttribute('data-trial-id')).toBe('gone');
    expect(region.tabIndex).toBe(-1);
  });
});

describe('a stand-in in a lab', () => {
  const stub: Instrument = {
    name: 'Stub',
    initialState: () => ({}),
    render: () => <div data-testid="stub-content">stub</div>,
  };
  /** Its marks never finish loading, so its trial stays a stand-in. */
  const pending: Instrument = {
    name: 'Pending',
    initialState: () => ({}),
    render: () => <div data-testid="pending-content" />,
    annotations: {
      targets: () => [],
      storage: { load: () => new Promise(() => {}), save: () => {} },
    },
  };

  let lab: LabContextValue | null = null;
  let store: LabStore | null = null;
  function Capture() {
    store = useContext(LabStoreContext)?.store ?? null;
    return (
      <LabContext.Consumer>
        {(value) => {
          lab = value;
          return null;
        }}
      </LabContext.Consumer>
    );
  }
  /** Read through a call, so TypeScript does not narrow `lab` to null across the render. */
  function current(): LabContextValue {
    if (!lab) throw new Error('the lab did not mount');
    return lab;
  }
  function labStore(): LabStore {
    if (!store) throw new Error('the lab did not mount');
    return store;
  }
  const standInOf = (id: string) =>
    document.querySelector(`[data-trial-id="${id}"]`) as HTMLElement;

  async function mountLab() {
    lab = null;
    store = null;
    await renderSettled(
      <Lab instruments={[stub, pending]} opening={['Stub']}>
        <Capture />
      </Lab>,
      { wrapper: withIcons },
    );
  }

  it('takes the focus a press in a trial whose instrument is gone gives it', async () => {
    await mountLab();
    act(() => {
      labStore()
        .getState()
        .addTrial({
          id: 'gone',
          instrumentName: 'Renamed',
          config: {},
          state: {},
          view: { zoom: 1, pan: { x: 0, y: 0 } },
        });
    });
    expect(current().focusedTrialId).not.toBe('gone');
    const standIn = screen.getByRole('region', { name: 'Trial Renamed' });
    fireEvent.pointerDown(screen.getByText('Unknown instrument: Renamed'));
    expect(current().focusedTrialId).toBe('gone');
    expect(standIn.getAttribute('data-focused')).toBe('true');
  });

  it('shows a trial waiting on its marks as busy, and a press in it takes the focus', async () => {
    await mountLab();
    let waiting = '';
    await act(async () => {
      waiting = current().addTrial('Pending') ?? '';
    });
    await act(async () => current().addTrial('Stub'));
    expect(current().focusedTrialId).not.toBe(waiting);
    const standIn = standInOf(waiting);
    expect(standIn.getAttribute('aria-busy')).toBe('true');
    const status = within(standIn).getByRole('status');
    expect(document.querySelectorAll('.lk-trial--loading')).toHaveLength(1);
    fireEvent.pointerDown(status);
    expect(current().focusedTrialId).toBe(waiting);
  });

  it('closes a trial whose marks never finish loading', async () => {
    await mountLab();
    let waiting = '';
    await act(async () => {
      waiting = current().addTrial('Pending') ?? '';
    });
    const close = within(standInOf(waiting)).getByRole('button', { name: 'Close trial' });
    expect(close.getAttribute('aria-disabled')).not.toBe('true');
    await act(async () => fireEvent.click(close));
    expect(current().trials.map((t) => t.id)).not.toContain(waiting);
    expect(document.querySelector('.lk-trial--loading')).toBeNull();
  });
});
