import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { createMemoryAdapter } from '@weasel-js/storage';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useEffect, useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { TrialContribution } from '../chrome/types';
import type { Instrument } from '../instrument/types';
import { LabStoreContext } from '../state/context';
import { CatchRecords, createCatch, flushCaught } from '../state/records.fixture';
import type { LabStore } from '../state/store';
import { Lab } from './Lab';
import { LabContext, type LabContextValue } from './LabContext';
import { panelNodeId } from './workspaceStore';

const bare: Instrument = {
  name: 'Bare',
  initialState: () => ({}),
  render: () => null,
};

const notes: TrialContribution = {
  id: 'notes',
  region: 'sidebar',
  item: {
    title: 'Notes',
    body: (
      <p data-testid="notes-body" tabIndex={-1}>
        jot
      </p>
    ),
  },
};

const floater: TrialContribution = {
  id: 'floater',
  region: 'sidebar',
  item: {
    title: 'Floater',
    undockAs: 'floating',
    body: <p data-testid="floater-body">hover</p>,
  },
};

const pinned: TrialContribution = {
  id: 'pinned',
  region: 'sidebar',
  item: { title: 'Pinned', undockable: false, body: <p>stay</p> },
};

async function renderLab() {
  return renderSettled(<Lab title="T" instruments={[bare]} chrome={[notes]} />, {
    wrapper: withIcons,
  });
}

describe('undocking a sidebar section', () => {
  it('starts docked inside the trial sidebar', async () => {
    const { container } = await renderLab();
    const sidebar = container.querySelector('.lk-trial__sidebar');
    expect(sidebar).toContainElement(screen.getByTestId('notes-body'));
  });

  it('moves the section out of the sidebar and into a workspace panel', async () => {
    const { container } = await renderLab();
    await userEvent.click(screen.getByRole('button', { name: 'Undock Notes' }));

    expect(container.querySelector('.lk-trial__sidebar')).toBeNull();
    const panel = container.querySelector('.lk-panel-tile');
    expect(panel).toContainElement(screen.getByTestId('notes-body'));
  });

  it('docks it back', async () => {
    const { container } = await renderLab();
    await userEvent.click(screen.getByRole('button', { name: 'Undock Notes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Dock Notes' }));

    expect(container.querySelector('.lk-panel-tile')).toBeNull();
    expect(container.querySelector('.lk-trial__sidebar')).toContainElement(
      screen.getByTestId('notes-body'),
    );
  });

  it('sends a section declaring undockAs floating to the floating layer', async () => {
    const { container } = await renderSettled(
      <Lab title="T" instruments={[bare]} chrome={[floater]} />,
      { wrapper: withIcons },
    );
    await userEvent.click(screen.getByRole('button', { name: 'Undock Floater' }));

    const floating = container.querySelector('.lk-workspace__floating');
    expect(floating).toContainElement(screen.getByTestId('floater-body'));
    expect(container.querySelector('.lk-panel-tile--floating')).not.toBeNull();
  });

  it('keeps every trial mounted when the first floating panel appears', async () => {
    let mounts = 0;
    function Counted() {
      useEffect(() => {
        mounts += 1;
      }, []);
      return null;
    }
    const counted: Instrument = { ...bare, render: () => <Counted /> };
    await renderSettled(<Lab title="T" instruments={[counted]} chrome={[floater]} />, {
      wrapper: withIcons,
    });
    expect(mounts).toBe(1);
    await userEvent.click(screen.getByRole('button', { name: 'Undock Floater' }));
    expect(screen.getByTestId('floater-body')).toBeInTheDocument();
    expect(mounts).toBe(1);
  });

  it('keeps a section body mounted, with its own state, as it undocks and docks', async () => {
    let mounts = 0;
    function Tally() {
      const [n, setN] = useState(0);
      useEffect(() => {
        mounts += 1;
      }, []);
      return (
        <button type="button" onClick={() => setN(n + 1)}>
          {`tally ${n}`}
        </button>
      );
    }
    const tally: TrialContribution = {
      id: 'tally',
      region: 'sidebar',
      item: { title: 'Tally', body: <Tally /> },
    };
    const { container } = await renderSettled(
      <Lab title="T" instruments={[bare]} chrome={[tally]} />,
      { wrapper: withIcons },
    );
    await userEvent.click(screen.getByRole('button', { name: 'tally 0' }));
    await userEvent.click(screen.getByRole('button', { name: 'Undock Tally' }));
    expect(container.querySelector('.lk-panel-tile')).toContainElement(
      screen.getByRole('button', { name: 'tally 1' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Dock Tally' }));
    expect(container.querySelector('.lk-trial__sidebar')).toContainElement(
      screen.getByRole('button', { name: 'tally 1' }),
    );
    expect(mounts).toBe(1);
  });

  it('gives the trial the whole width while every section is out, and the body its state back after', async () => {
    let mounts = 0;
    function Tally() {
      const [n, setN] = useState(0);
      useEffect(() => {
        mounts += 1;
      }, []);
      return (
        <button type="button" onClick={() => setN(n + 1)}>
          {`tally ${n}`}
        </button>
      );
    }
    const only: Instrument = {
      ...bare,
      chrome: [{ id: 'tally', region: 'sidebar', item: { title: 'Tally', body: <Tally /> } }],
    };
    const { container } = await renderSettled(<Lab title="T" instruments={[only]} />, {
      wrapper: withIcons,
    });
    await userEvent.click(screen.getByRole('button', { name: 'tally 0' }));
    await userEvent.click(screen.getByRole('button', { name: 'Undock Tally' }));
    expect(container.querySelector('.lk-trial__sidebar')).toBeNull();
    expect(container.querySelector('.lk-trial__body [role="separator"]')).toBeNull();
    expect(container.querySelector('.lk-panel-tile')).toContainElement(
      screen.getByRole('button', { name: 'tally 1' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Dock Tally' }));
    expect(container.querySelector('.lk-trial__sidebar')).toContainElement(
      screen.getByRole('button', { name: 'tally 1' }),
    );
    expect(mounts).toBe(1);
  });

  it('keeps the sidebar for a contribution that draws itself', async () => {
    const drawn: TrialContribution = {
      id: 'drawn',
      region: 'sidebar',
      render: () => <p data-testid="drawn">here</p>,
    };
    const { container } = await renderSettled(
      <Lab title="T" instruments={[bare]} chrome={[notes, drawn]} />,
      { wrapper: withIcons },
    );
    await userEvent.click(screen.getByRole('button', { name: 'Undock Notes' }));
    expect(container.querySelector('.lk-trial__sidebar')).toContainElement(
      screen.getByTestId('drawn'),
    );
  });

  it('offers no tear-out control on a section that opts out', async () => {
    await renderSettled(<Lab title="T" instruments={[bare]} chrome={[pinned]} />, {
      wrapper: withIcons,
    });
    expect(screen.queryByRole('button', { name: 'Undock Pinned' })).toBeNull();
  });

  describe('a section declared dock-only', () => {
    const tiles = (root: HTMLElement) => root.querySelectorAll('.lk-panel-tile').length;

    it('stays in the sidebar when ctx.undockPanel asks to tear it out', async () => {
      const tearer: TrialContribution = {
        id: 'tearer',
        region: 'sidebar',
        render: (ctx) => (
          <button type="button" onClick={() => ctx.undockPanel('pinned')}>
            tear
          </button>
        ),
      };
      const { container } = await renderSettled(
        <Lab title="T" instruments={[bare]} chrome={[pinned, tearer]} />,
        { wrapper: withIcons },
      );
      await userEvent.click(screen.getByRole('button', { name: 'tear' }));
      expect(tiles(container)).toBe(0);
      expect(container.querySelector('.lk-trial__sidebar')).toContainElement(
        screen.getByText('stay'),
      );
    });

    it('comes back beside the trial when a torn-out section is pinned, and out again when unpinned', async () => {
      const pinnedNotes: TrialContribution = {
        ...notes,
        item: { ...(notes.item as object), undockable: false },
      } as TrialContribution;
      const lab = (chrome: TrialContribution[]) => (
        <Lab title="T" instruments={[bare]} chrome={chrome} />
      );
      const view = await renderSettled(lab([notes]), { wrapper: withIcons });
      await userEvent.click(screen.getByRole('button', { name: 'Undock Notes' }));
      expect(tiles(view.container)).toBe(1);
      await act(async () => view.rerender(lab([pinnedNotes])));
      expect(tiles(view.container)).toBe(0);
      expect(view.container.querySelector('.lk-trial__sidebar')).toContainElement(
        screen.getByTestId('notes-body'),
      );
      await act(async () => view.rerender(lab([notes])));
      expect(tiles(view.container)).toBe(1);
    });
  });

  describe('while its section is not shown', () => {
    const panels = (root: HTMLElement) => root.querySelectorAll('.lk-panel-tile').length;

    async function undocked(chrome: TrialContribution[], instrument = bare) {
      let store: LabStore | null = null;
      const lab = (
        props: { hide?: string[]; suppress?: string[]; instruments?: Instrument[] } = {},
      ) => (
        <Lab title="T" instruments={[instrument]} chrome={chrome} {...props}>
          <LabStoreContext.Consumer>
            {(value) => {
              store = value?.store ?? null;
              return null;
            }}
          </LabStoreContext.Consumer>
        </Lab>
      );
      const view = await renderSettled(lab(), { wrapper: withIcons });
      await userEvent.click(screen.getByRole('button', { name: 'Undock Notes' }));
      expect(panels(view.container)).toBe(1);
      const show = (props?: Parameters<typeof lab>[0]) =>
        act(async () => view.rerender(lab(props)));
      return { ...view, show, store: () => store as unknown as LabStore };
    }

    it('takes the panel away when the section is hidden, and brings it back as it was', async () => {
      const { container, show, store } = await undocked([notes]);
      const [key] = Object.keys(store().getState().undockedPanels);
      const node = panelNodeId(key as string);
      const extents = { [node]: { span: { cols: 2, rows: 1 } } };
      await act(async () => store().getState().setLayout(extents));
      await show({ hide: ['notes'] });
      expect(panels(container)).toBe(0);
      expect(store().getState().layout).toEqual(extents);
      await show();
      expect(container.querySelector('.lk-panel-tile')).toContainElement(
        screen.getByTestId('notes-body'),
      );
      expect(screen.getByRole('button', { name: 'Dock Notes' })).toBeInTheDocument();
      expect(store().getState().layout).toEqual(extents);
    });

    it('takes the panel away when the section is suppressed', async () => {
      const { container, show } = await undocked([notes]);
      await show({ suppress: ['notes'] });
      expect(panels(container)).toBe(0);
    });

    it('takes the panel away when a replaced instrument no longer has the section', async () => {
      const { container, show } = await undocked([], { ...bare, chrome: [notes] });
      await show({ instruments: [bare] });
      expect(panels(container)).toBe(0);
      await show({ instruments: [{ ...bare, chrome: [notes] }] });
      expect(panels(container)).toBe(1);
    });

    it('opens a saved lab with no panel for it, and with one once it is shown', async () => {
      const storage = createMemoryAdapter();
      const records = createCatch();
      const lab = (hide: string[]) => (
        <Lab instruments={[bare]} chrome={[notes]} hide={hide} storageKey="u" storage={storage}>
          <CatchRecords into={records} />
        </Lab>
      );
      const first = await renderSettled(lab([]), { wrapper: withIcons });
      await userEvent.click(await screen.findByRole('button', { name: 'Undock Notes' }));
      await flushCaught(records);
      first.unmount();

      const { container, rerender } = await renderSettled(lab(['notes']), { wrapper: withIcons });
      await screen.findByRole('region', { name: 'Trial Bare' });
      expect(panels(container)).toBe(0);
      await act(async () => rerender(lab([])));
      expect(panels(container)).toBe(1);
      expect(screen.getByRole('button', { name: 'Dock Notes' })).toBeInTheDocument();
    });
  });

  describe('when its trial leaves', () => {
    let lab: LabContextValue | null = null;
    const capture = (
      <LabContext.Consumer>
        {(value) => {
          if (value) lab = value;
          return null;
        }}
      </LabContext.Consumer>
    );

    async function undockInFirstOfTwo() {
      const view = await renderSettled(
        <Lab title="T" instruments={[bare]} chrome={[notes]}>
          {capture}
        </Lab>,
        { wrapper: withIcons },
      );
      await act(async () => lab?.addTrial('Bare'));
      const [undock] = screen.getAllByRole('button', { name: 'Undock Notes' });
      await userEvent.click(undock as HTMLElement);
      expect(view.container.querySelector('.lk-panel-tile')).not.toBeNull();
      return view;
    }

    it('sends a key pressed in the panel to its own trial, not the one focused last', async () => {
      const { container } = await undockInFirstOfTwo();
      const [first, second] = lab?.trials.map((t) => t.id) ?? [];
      const trials = container.querySelectorAll('.lk-trial');
      await act(async () => fireEvent.pointerDown(trials[1] as Element, { button: 0 }));
      expect(lab?.focusedTrialId).toBe(second);
      const spot = container.querySelector<HTMLElement>(
        '.lk-panel-tile [data-testid="notes-body"]',
      );
      await act(async () => spot?.focus());
      expect(lab?.focusedTrialId).toBe(first);
      await act(async () => fireEvent.keyDown(spot as HTMLElement, { key: 's', ctrlKey: true }));
      expect(lab?.savedSnapshots.map((s) => s.trialId)).toEqual([first]);
    });

    it('takes the panel with it on close', async () => {
      const { container } = await undockInFirstOfTwo();
      const first = lab?.trials[0]?.id ?? '';
      await act(async () => lab?.closeTrial(first));
      expect(container.querySelector('.lk-panel-tile')).toBeNull();
    });

    it('takes the panel with it on a swap', async () => {
      const { container } = await undockInFirstOfTwo();
      const first = lab?.trials[0]?.id ?? '';
      await act(async () => lab?.swapTrial(first, 'Bare'));
      expect(container.querySelector('.lk-panel-tile')).toBeNull();
    });
  });
});
