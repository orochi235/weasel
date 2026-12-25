import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { createMemoryAdapter } from '@weasel-js/storage';
import { renderWithIcons, withIcons } from '@weasel-js/ui/testing/withIcons';
import { type ReactNode, useContext, useEffect } from 'react';
import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import type { Instrument } from '../instrument/types';
import { LabStoreContext } from '../state/context';
import type { LabStore } from '../state/store';
import { Lab } from './Lab';
import { LabContext, type LabContextValue } from './LabContext';
import type { LabProps } from './labProps';

const stub: Instrument = {
  name: 'Stub',
  defaultConfig: () => ({ count: 0 }),
  initialState: (config) => ({ value: (config as { count: number }).count }),
  render: () => <div data-testid="stub-content">stub</div>,
};

const stubB: Instrument = {
  ...stub,
  name: 'StubB',
  render: () => <div data-testid="stub-b-content">b</div>,
};

let labRef: LabContextValue | null = null;

function CaptureLab({ children }: { children?: ReactNode }) {
  return (
    <LabContext.Consumer>
      {(value) => {
        if (value) labRef = value;
        return children ?? null;
      }}
    </LabContext.Consumer>
  );
}

async function mountLab(props: Partial<Record<keyof LabProps, unknown>> = {}) {
  labRef = null;
  return renderSettled(
    <Lab {...({ instruments: [stub, stubB], opening: ['Stub'], ...props } as LabProps)}>
      <CaptureLab />
    </Lab>,
    { wrapper: withIcons },
  );
}

describe('<Lab>', () => {
  it('renders one trial by default', async () => {
    await mountLab();
    expect(screen.getAllByRole('region', { name: /trial/i })).toHaveLength(1);
  });

  it('addTrial adds a second trial', async () => {
    await mountLab();
    await act(async () => labRef?.addTrial('Stub'));
    expect(screen.getAllByRole('region', { name: /trial/i })).toHaveLength(2);
  });

  it('addTrial opens each trial on the config it was given', async () => {
    await mountLab();
    await act(async () => labRef?.addTrial('Stub', { config: { count: 7 } }));
    expect(labRef?.trials.map((t) => (t.config as { count: number }).count)).toEqual([0, 7]);
    expect(labRef?.trials.map((t) => (t.state as { value: number }).value)).toEqual([0, 7]);
  });

  it('closeTrial removes one when more than one exists', async () => {
    await mountLab();
    await act(async () => labRef?.addTrial('Stub'));
    const first = labRef?.trials[0];
    await act(async () => labRef?.closeTrial(first?.id ?? ''));
    expect(screen.getAllByRole('region', { name: /trial/i })).toHaveLength(1);
  });

  it('closeTrial is a no-op on the last trial', async () => {
    await mountLab();
    const only = labRef?.trials[0];
    await act(async () => labRef?.closeTrial(only?.id ?? ''));
    expect(screen.getAllByRole('region', { name: /trial/i })).toHaveLength(1);
  });

  it('cloneTrial inserts immediately after source', async () => {
    await mountLab();
    await act(async () => labRef?.addTrial('StubB'));
    const ws0 = labRef?.trials[0];
    const ws1 = labRef?.trials[1];
    await act(async () => labRef?.cloneTrial(ws0?.id ?? ''));
    const ids = labRef?.trials.map((w) => w.id) ?? [];
    expect(ids).toHaveLength(3);
    expect(ids[0]).toBe(ws0?.id);
    expect(ids[2]).toBe(ws1?.id);
  });

  it('resetTrial restores defaults', async () => {
    let store: LabStore | null = null;
    function CaptureStore() {
      store = useContext(LabStoreContext)?.store ?? null;
      return null;
    }
    await renderSettled(
      <Lab instruments={[stub]}>
        <CaptureLab>
          <CaptureStore />
        </CaptureLab>
      </Lab>,
      { wrapper: withIcons },
    );
    const ws = labRef?.trials[0];
    if (!ws) throw new Error('no trial');
    await act(async () => {
      store?.getState().updateTrialConfig(ws.id, 'count', 5);
      store?.getState().updateTrialState(ws.id, { value: 9 });
    });
    expect(labRef?.trials[0]?.config).toEqual({ count: 5 });
    expect(labRef?.trials[0]?.state).toEqual({ value: 9 });
    await act(async () => labRef?.resetTrial(ws.id));
    const reset = labRef?.trials[0];
    expect(reset?.config).toEqual({ count: 0 });
    expect(reset?.state).toEqual({ value: 0 });
  });

  it('resetTrial returns a pinned field to the auto it opened on', async () => {
    let store: LabStore | null = null;
    function CaptureStore() {
      store = useContext(LabStoreContext)?.store ?? null;
      return null;
    }
    await renderSettled(
      <Lab instruments={[stub]}>
        <CaptureLab>
          <CaptureStore />
        </CaptureLab>
      </Lab>,
      { wrapper: withIcons },
    );
    await act(async () => labRef?.addTrial('Stub', { config: { count: AUTO } }));
    const id = labRef?.trials[1]?.id ?? '';
    await act(async () => store?.getState().updateTrialConfig(id, 'count', 5));
    expect(labRef?.trials[1]?.auto).toBeUndefined();
    await act(async () => labRef?.resetTrial(id));
    expect(labRef?.trials[1]?.auto).toEqual(['count']);
  });

  it('mode="light" stamps light on the lab root', async () => {
    const { container } = await mountLab({ mode: 'light' });
    expect(container.querySelector('.lk-lab')?.getAttribute('data-wzl-mode')).toBe('light');
  });

  it('mode="dark" stamps dark on the lab root', async () => {
    const { container } = await mountLab({ mode: 'dark' });
    expect(container.querySelector('.lk-lab')?.getAttribute('data-wzl-mode')).toBe('dark');
  });

  it('mode="auto" resolves to a concrete mode', async () => {
    const { container } = await mountLab({ mode: 'auto' });
    expect(container.querySelector('.lk-lab')?.getAttribute('data-wzl-mode')).toMatch(
      /^(light|dark)$/,
    );
  });

  it('applies the interstellar theme in every mode', async () => {
    const { container } = await mountLab({ mode: 'light' });
    expect(container.querySelector('.lk-lab')?.getAttribute('data-wzl-theme')).toBe('interstellar');
  });

  it('setMode updates the stamped mode at runtime', async () => {
    const { container } = await mountLab({ mode: 'auto' });
    await act(async () => labRef?.setMode('light'));
    expect(container.querySelector('.lk-lab')?.getAttribute('data-wzl-mode')).toBe('light');
  });

  it('throws when opening names an unknown instrument', () => {
    expect(() => renderWithIcons(<Lab instruments={[stub]} opening={['Missing']} />)).toThrow(
      /Unknown instrument/,
    );
  });

  // The store reads its serializers while it is being built, so `<Lab>` is
  // the only thing positioned to collect them off the instruments. They went
  // uncollected for months, and an instrument holding anything JSON drops
  // lost it with no error.
  it('gives the store the serializers its instruments declare', async () => {
    const backing = new Map<string, unknown>();
    const mapped: Instrument = {
      ...stub,
      name: 'Mapped',
      initialState: () => ({ seen: new Set(['a']) }),
      serialize: (state) => ({ seen: [...(state as { seen: Set<string> }).seen] }),
      deserialize: (data) => ({ seen: new Set((data as { seen: string[] }).seen) }),
    };
    const storage = () => createMemoryAdapter(backing);

    const first = await renderSettled(
      <Lab instruments={[mapped]} storage={storage()} storageKey="s" />,
      { wrapper: withIcons },
    );
    await waitFor(() => expect(JSON.stringify([...backing.values()])).toContain('"seen":["a"]'));
    first.unmount();

    await mountLab({
      instruments: [mapped],
      opening: ['Mapped'],
      storage: storage(),
      storageKey: 's',
    });
    await waitFor(() => expect(labRef?.trials[0]).toBeDefined());
    expect((labRef?.trials[0]?.state as { seen: Set<string> } | undefined)?.seen).toEqual(
      new Set(['a']),
    );
  });
});

describe('instruments that change while mounted', () => {
  it('fills an open trial’s config before its replaced instrument renders', async () => {
    const v1: Instrument = {
      name: 'Grow',
      defaultConfig: () => ({ size: 1 }),
      initialState: () => ({}),
      render: () => null,
    };
    const seenByV2: Array<{ color?: string }> = [];
    const v2: Instrument = {
      ...v1,
      defaultConfig: () => ({ size: 1, color: 'red' }),
      render: ({ config }) => {
        seenByV2.push(config as { color?: string });
        return null;
      },
    };
    const view = await renderSettled(
      <Lab instruments={[v1]}>
        <CaptureLab />
      </Lab>,
      { wrapper: withIcons },
    );
    view.rerender(
      <Lab instruments={[v2]}>
        <CaptureLab />
      </Lab>,
    );
    expect(labRef?.trials[0]?.config).toEqual({ size: 1, color: 'red' });
    expect(seenByV2.length).toBeGreaterThan(0);
    expect(seenByV2.every((c) => c.color === 'red')).toBe(true);
  });

  it('opens a trial of an instrument added after mount', async () => {
    const later: Instrument = { ...stub, name: 'Later' };
    const view = await renderSettled(
      <Lab instruments={[stub]}>
        <CaptureLab />
      </Lab>,
      { wrapper: withIcons },
    );
    view.rerender(
      <Lab instruments={[stub, later]} opening={['Stub']}>
        <CaptureLab />
      </Lab>,
    );
    await act(async () => labRef?.addTrial('Later'));
    expect(labRef?.trials.map((t) => t.instrumentName)).toEqual(['Stub', 'Later']);
    expect(screen.queryByText(/Unknown instrument/)).toBeNull();
  });

  it('keeps a trial’s content mounted across an instrument swap', async () => {
    let mounts = 0;
    function Probe() {
      useEffect(() => {
        mounts += 1;
      }, []);
      return <p>probe</p>;
    }
    const v1: Instrument = {
      name: 'Keep',
      initialState: () => ({}),
      render: () => <Probe />,
    };
    const v2: Instrument = { ...v1, defaultConfig: () => ({ extra: 1 }) };
    const view = await renderSettled(<Lab instruments={[v1]} />, {
      wrapper: withIcons,
    });
    view.rerender(<Lab instruments={[v2]} />);
    expect(mounts).toBe(1);
  });
});

describe('focused trial', () => {
  const regions = () => screen.getAllByRole('region', { name: /trial/i });
  const framed: Instrument = {
    ...stub,
    name: 'Framed',
    render: () => <iframe title="story frame" />,
  };

  it('is the only trial until another opens, then the one that opened', async () => {
    await mountLab();
    expect(labRef?.focusedTrialId).toBe(labRef?.trials[0]?.id);
    await act(async () => labRef?.addTrial('StubB'));
    expect(labRef?.focusedTrialId).toBe(labRef?.trials[1]?.id);
    await act(async () => labRef?.cloneTrial(labRef?.trials[0]?.id ?? ''));
    expect(labRef?.focusedTrialId).toBe(labRef?.trials[1]?.id);
    expect(labRef?.trials.map((t) => t.instrumentName)).toEqual(['Stub', 'Stub', 'StubB']);
  });

  it('moves to a trial a pointer goes down in', async () => {
    await mountLab();
    await act(async () => labRef?.addTrial('StubB'));
    fireEvent.pointerDown(within(regions()[0] as HTMLElement).getByTestId('stub-content'));
    expect(labRef?.focusedTrialId).toBe(labRef?.trials[0]?.id);
  });

  it('moves to a trial focus moves into', async () => {
    await mountLab();
    await act(async () => labRef?.addTrial('StubB'));
    await act(async () => (regions()[0] as HTMLElement).focus());
    expect(labRef?.focusedTrialId).toBe(labRef?.trials[0]?.id);
  });

  it('moves to a trial whose frame takes focus, which fires nothing in the lab’s document', async () => {
    await mountLab({ instruments: [framed, stubB], opening: ['Framed'] });
    await act(async () => labRef?.addTrial('StubB'));
    await act(async () => screen.getByTitle('story frame').focus());
    fireEvent.blur(window);
    await waitFor(() => expect(labRef?.focusedTrialId).toBe(labRef?.trials[0]?.id));
  });

  it('falls back to the first trial when the focused one closes', async () => {
    await mountLab();
    await act(async () => labRef?.addTrial('StubB'));
    await act(async () => labRef?.closeTrial(labRef?.trials[1]?.id ?? ''));
    expect(labRef?.focusedTrialId).toBe(labRef?.trials[0]?.id);
  });

  it('is marked on its trial only when there is more than one', async () => {
    await mountLab();
    expect(regions()[0]).not.toHaveAttribute('data-focused');
    await act(async () => labRef?.addTrial('StubB'));
    expect(regions()[1]).toHaveAttribute('data-focused', 'true');
    expect(regions()[0]).not.toHaveAttribute('data-focused');
  });
});

describe('swapTrial', () => {
  it('runs another instrument in the trial’s place, and keeps focus on that place', async () => {
    await mountLab();
    await act(async () => labRef?.addTrial('Stub'));
    const second = labRef?.trials[1]?.id;
    await act(async () => labRef?.focusTrial(labRef?.trials[0]?.id ?? ''));
    let swapped: string | null | undefined;
    await act(async () => {
      swapped = labRef?.swapTrial(labRef?.trials[0]?.id ?? '', 'StubB');
    });
    expect(labRef?.trials.map((t) => t.instrumentName)).toEqual(['StubB', 'Stub']);
    expect(swapped).toBe(labRef?.trials[0]?.id);
    expect(labRef?.swapTrial('no such trial', 'StubB')).toBeNull();
    expect(labRef?.trials[1]?.id).toBe(second);
    expect(labRef?.focusedTrialId).toBe(labRef?.trials[0]?.id);
    expect(screen.getByTestId('stub-b-content')).toBeInTheDocument();
  });

  it('focuses the replacement of a trial focused in the same handler', async () => {
    await mountLab();
    await act(async () => labRef?.addTrial('Stub'));
    await act(async () => labRef?.focusTrial(labRef?.trials[0]?.id ?? ''));
    const second = labRef?.trials[1]?.id ?? '';
    let swapped: string | null | undefined;
    await act(async () => {
      labRef?.focusTrial(second);
      swapped = labRef?.swapTrial(second, 'StubB');
    });
    expect(labRef?.focusedTrialId).toBe(swapped);
  });

  it('leaves focus where it was when the swapped trial did not have it', async () => {
    await mountLab();
    await act(async () => labRef?.addTrial('Stub'));
    const focused = labRef?.focusedTrialId;
    await act(async () => labRef?.swapTrial(labRef?.trials[0]?.id ?? '', 'StubB'));
    expect(labRef?.focusedTrialId).toBe(focused);
  });
});
