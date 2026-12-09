import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { renderWithIcons, withIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import type { LabContribution } from '../chrome/labTypes';
import type { TrialContribution } from '../chrome/types';
import { icon } from '../icons.gen';
import type { Instrument } from '../instrument/types';
import { labLoupe } from '../loupe/lens/LabLoupe';
import { Lab } from './Lab';

const Glyph = icon('ui:add');
const bare: Instrument = {
  name: 'Bare',
  initialState: () => ({}),
  render: () => null,
};

/** React logs the error it re-throws from a failed render; the assertions are
 *  on the throw itself, so the console noise is not informative. */
function silenceRenderError(): void {
  vi.spyOn(console, 'error').mockImplementation(() => {});
}

describe('<Lab> chrome', () => {
  it('renders a consumer contribution', async () => {
    const extra: TrialContribution = {
      id: 'export-data',
      region: 'toolbar',
      item: { icon: Glyph, label: 'Export', onActivate: () => {} },
    };
    await renderSettled(<Lab title="T" instruments={[bare]} chrome={[extra]} />, {
      wrapper: withIcons,
    });
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
  });

  it('puts the expand toggle in the trial title bar instead of the tile corner', async () => {
    await renderSettled(<Lab title="T" instruments={[bare]} />, {
      wrapper: withIcons,
    });
    expect(screen.queryByRole('button', { name: 'Expand' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Expand trial' }));
    expect(document.querySelector('.lk-lightbox--expanded .lk-trial')).not.toBeNull();
  });

  it('suppresses a built-in by id', async () => {
    await renderSettled(<Lab title="T" instruments={[bare]} suppress={['snapshot']} />, {
      wrapper: withIcons,
    });
    expect(screen.queryByRole('button', { name: 'Save snapshot' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Clone trial' })).toBeInTheDocument();
  });

  it('throws when a consumer id collides with a built-in', async () => {
    silenceRenderError();
    const clash: TrialContribution = {
      id: 'clone',
      region: 'toolbar',
      item: { icon: Glyph, label: 'Mine', onActivate: () => {} },
    };
    expect(() => renderWithIcons(<Lab title="T" instruments={[bare]} chrome={[clash]} />)).toThrow(
      /duplicate contribution id "clone"/,
    );
  });

  it('throws when a consumer id is one a built-in takes only at times, before the built-in appears', async () => {
    silenceRenderError();
    const clash: TrialContribution = {
      id: 'snapshot-load',
      region: 'toolbar',
      item: { icon: Glyph, label: 'Mine', onActivate: () => {} },
    };
    expect(() =>
      renderWithIcons(
        <Lab title="T" instruments={[bare]} chrome={[clash]} suppress={['snapshot-load']} />,
      ),
    ).toThrow(/"snapshot-load" belongs to a built-in the trial adds at times/);
  });

  it('suppresses the view controls before the trial has a view to size them by', async () => {
    const sized: Instrument = {
      ...bare,
      name: 'Sized',
      canvas: {
        layers: [],
        initialView: ({ width }) => ({ zoom: width / 100, pan: { x: 0, y: 0 } }),
      },
    };
    await renderSettled(
      <Lab
        title="T"
        instruments={[sized]}
        suppress={['zoom-out', 'zoom-in', 'actual-size', 'zoom-control', 'scale', 'fps']}
      />,
      { wrapper: withIcons },
    );
    expect(document.querySelector('.lk-viewport-controls')).toBeNull();
  });

  it('throws when suppressing an id that is not there', async () => {
    silenceRenderError();
    expect(() =>
      renderWithIcons(<Lab title="T" instruments={[bare]} suppress={['nope']} />),
    ).toThrow(/cannot suppress "nope"/);
  });

  it('renders an instrument-declared contribution', async () => {
    const withChrome: Instrument = {
      ...bare,
      chrome: [{ id: 'mine', region: 'status', item: { text: 'ready' } }],
    };
    await renderSettled(<Lab title="T" instruments={[withChrome]} />, {
      wrapper: withIcons,
    });
    expect(screen.getByText('ready')).toBeInTheDocument();
  });

  it('renders an aside contribution in its own pane, after the workspace', async () => {
    await renderSettled(
      <Lab
        title="T"
        instruments={[bare]}
        labChrome={[{ id: 'notes', region: 'aside', item: { title: 'Notes', body: <p>jot</p> } }]}
      />,
      { wrapper: withIcons },
    );
    const body = screen.getByText('jot');
    const trial = screen.getByRole('region', { name: /trial/i });
    expect(body.closest('.lk-lab__aside')).not.toBeNull();
    expect(trial.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('separator', { name: /Lab aside/ })).toBeInTheDocument();
  });

  it('keeps its trials mounted while a sidebar or aside pane comes and goes', async () => {
    const sidebar = {
      id: 'tree',
      region: 'sidebar',
      item: { title: 'Tree', body: <p>tree</p> },
    } as const;
    const aside = {
      id: 'notes',
      region: 'aside',
      item: { title: 'Notes', body: <p>jot</p> },
    } as const;
    const lab = (labChrome: LabContribution[]) => (
      <Lab title="T" instruments={[bare]} labChrome={labChrome} />
    );
    const { rerender } = await renderSettled(lab([]), { wrapper: withIcons });
    const trial = screen.getByRole('region', { name: /trial/i });
    for (const next of [[aside], [sidebar, aside], [sidebar], []]) {
      await act(async () => rerender(lab(next)));
      expect(screen.getByRole('region', { name: /trial/i })).toBe(trial);
    }
    expect(screen.queryByText('tree')).toBeNull();
  });

  it('mounts the full loupe over the body by default', async () => {
    await renderSettled(<Lab title="T" instruments={[bare]} />, { wrapper: withIcons });
    await waitFor(() => expect(document.querySelectorAll('.lk-lab-loupe')).toHaveLength(1));
  });

  it('mounts no loupe given `loupe={false}`', async () => {
    await renderSettled(<Lab title="T" instruments={[bare]} loupe={false} />, {
      wrapper: withIcons,
    });
    expect(document.querySelector('.lk-lab-loupe')).toBeNull();
  });

  it('drops a `labLoupe` also passed in `labChrome`, with a warning, and mounts the loupe once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await renderSettled(<Lab title="T" instruments={[bare]} labChrome={[labLoupe]} />, {
      wrapper: withIcons,
    });
    await waitFor(() => expect(document.querySelectorAll('.lk-lab-loupe')).toHaveLength(1));
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/"lk-loupe" in `labChrome` is dropped/),
    );
    warn.mockRestore();
  });
});
