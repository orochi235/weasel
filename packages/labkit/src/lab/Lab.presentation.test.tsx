import { act, fireEvent, waitFor } from '@testing-library/react';
import { actSettled, renderSettled } from '@weasel-js/react/testing/renderSettled';
import { createMemoryAdapter } from '@weasel-js/storage';
import { renderWithIcons, withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import { labPrefix } from '../state/labRecords';
import { Lab } from './Lab';
import { LabContext, type LabContextValue } from './LabContext';
import { AllChrome } from './LabFullChrome.stories';
import type { LabProps } from './labProps';
import { type Presentation, usePresentation } from './presentation';

const stub: Instrument = {
  name: 'Stub',
  defaultConfig: () => ({ count: 0 }),
  initialState: (config) => ({ value: (config as { count: number }).count }),
  render: ({ state }) => <div data-testid="stub-content">{(state as { value: number }).value}</div>,
};

let presentation: Presentation | null = null;
let lab: LabContextValue | null = null;
function Capture() {
  presentation = usePresentation();
  return (
    <LabContext.Consumer>
      {(value) => {
        lab = value;
        return null;
      }}
    </LabContext.Consumer>
  );
}

function mountLab(props: Partial<LabProps> = {}) {
  return renderSettled(
    <Lab {...({ instruments: [stub], ...props } as LabProps)}>
      {props.children}
      <Capture />
    </Lab>,
    { wrapper: withIcons },
  );
}

const root = (container: HTMLElement) => container.querySelector('.lk-lab') as HTMLElement;
const presented = (container: HTMLElement) =>
  container.querySelectorAll<HTMLElement>('.lk-trial[data-lk-presented]');

afterEach(() => {
  presentation = null;
  lab = null;
  history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('<Lab present>', () => {
  it('keeps the full chrome story on its opening trial until presentation ends', async () => {
    history.replaceState(null, '', '/?present');
    await mountLab(AllChrome.args);
    expect(presentation?.active).toBe(true);
    expect(lab?.trials).toHaveLength(1);
    expect(lab?.trials[0]?.instrumentName).toBe('Spectrometer');
    const openingId = lab?.trials[0]?.id;
    expect(lab?.focusedTrialId).toBe(openingId);
    await act(async () => presentation?.exit());
    expect(lab?.trials).toHaveLength(3);
  });

  it('presents one trial opened on the seed', async () => {
    const { container, getByTestId } = await mountLab({
      present: true,
      seed: { config: { count: 4 } },
    });
    expect(root(container).classList.contains('lk-lab--present')).toBe(true);
    expect(presented(container)).toHaveLength(1);
    expect(presented(container)[0]?.querySelector('.lk-trial__stage')).not.toBeNull();
    expect(getByTestId('stub-content').textContent).toBe('4');
    expect(presentation?.active).toBe(true);
  });

  it('presents from `?present` in the URL', async () => {
    history.replaceState(null, '', '/?present');
    const { container } = await mountLab();
    expect(presented(container)).toHaveLength(1);
  });

  it('presents a bare embed from `?bare`, on its `bg`', async () => {
    history.replaceState(null, '', '/?bare&bg=10203080');
    const { container } = await mountLab();
    expect(presented(container)).toHaveLength(1);
    expect(root(container).style.getPropertyValue('--lk-lab-bg')).toBe('#10203080');
  });

  it('keeps a stored lab presenting under its own key', async () => {
    const storage = createMemoryAdapter();
    const { unmount } = await mountLab({ present: true, storageKey: 'lab', storage });
    await waitFor(async () =>
      expect((await storage.list(labPrefix('lab:present'))).length).toBeGreaterThan(0),
    );
    unmount();
    expect(await storage.list(labPrefix('lab'))).toEqual([]);
  });

  it('refuses a storageKey ending in the suffix presentations are kept under', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderWithIcons(<Lab instruments={[stub]} storageKey="editor:present" />)).toThrow(
      RangeError,
    );
  });

  it('claims the document root only inside a frame', async () => {
    const inline = await mountLab({ present: true });
    expect(root(inline.container).classList.contains('lk-lab--framed')).toBe(false);
    inline.unmount();
    vi.spyOn(window, 'self', 'get').mockReturnValue({} as Window & typeof globalThis);
    const framed = await mountLab({ present: true });
    expect(root(framed.container).classList.contains('lk-lab--framed')).toBe(true);
  });

  it('answers framed for the window the lab is rendered into', async () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    try {
      const frameDoc = frame.contentDocument as Document;
      const container = frameDoc.body.appendChild(frameDoc.createElement('div'));
      const lab = await renderSettled(<Lab instruments={[stub]} present />, {
        container,
        baseElement: frameDoc.body,
        wrapper: withIcons,
      });
      expect(root(container).classList.contains('lk-lab--framed')).toBe(true);
      lab.unmount();
    } finally {
      frame.remove();
    }
  });

  it.each(['?present', '?still'])(
    'reads %s and claims the title in the rendered document',
    async (search) => {
      const oldQuery = window.location.href;
      const parentTitle = document.title;
      const frame = document.body.appendChild(document.createElement('iframe'));
      try {
        const frameDoc = frame.contentDocument as Document;
        frameDoc.title = 'Frame';
        const container = frameDoc.body.appendChild(frameDoc.createElement('div'));
        const options = { container, baseElement: frameDoc.body, wrapper: withIcons };
        window.history.replaceState(null, '', search);
        const ordinary = await renderSettled(
          <Lab instruments={[stub]} documentTitle="Bench" />,
          options,
        );
        expect(presented(container)).toHaveLength(0);
        expect(frameDoc.title).toBe('Bench');
        expect(document.title).toBe(parentTitle);
        ordinary.unmount();
        expect(frameDoc.title).toBe('Frame');
      } finally {
        window.history.replaceState(null, '', oldQuery);
        frame.remove();
      }
    },
  );

  it('does not leave on Escape, having nowhere to go back to', async () => {
    const { container } = await mountLab({ present: true });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(presented(container)).toHaveLength(1);
  });

  it('warns that a seed is ignored when the lab does not start presenting', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await mountLab({ seed: { config: { count: 4 } } });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('`seed`'));
  });
});

const timed: Instrument = { ...stub, name: 'Timed', clock: { duration: 3_600_000 } };

describe('a presented trial’s play controls', () => {
  const mountTimed = (props: Partial<LabProps> = {}) =>
    mountLab({ instruments: [timed], ...props });

  it('show for a trial with a clock, and answer Space', async () => {
    const { getByRole } = await mountTimed({ present: true });
    expect(getByRole('button', { name: 'Play' })).not.toBeNull();
    await actSettled(async () => fireEvent.keyDown(document.body, { key: ' ' }));
    expect(getByRole('button', { name: 'Pause' })).not.toBeNull();
  });

  it('show only while the trial is presented', async () => {
    const { queryByRole } = await mountTimed();
    expect(queryByRole('button', { name: 'Play' })).toBeNull();
    await act(async () => presentation?.enter());
    expect(queryByRole('button', { name: 'Play' })).not.toBeNull();
  });

  it('are left off with `transport={false}`', async () => {
    const { queryByRole } = await mountTimed({ present: true, transport: false });
    expect(queryByRole('button', { name: 'Play' })).toBeNull();
  });
});

describe('usePresentation', () => {
  it('presents the focused trial and returns on Escape', async () => {
    const { container } = await mountLab();
    await act(async () => lab?.addTrial('Stub', { config: { count: 2 } }));
    await act(async () => lab?.focusTrial(lab.trials[1]?.id as string));
    expect(presented(container)).toHaveLength(0);

    await act(async () => presentation?.enter());
    expect(presented(container)).toHaveLength(1);
    expect(presented(container)[0]?.dataset.trialId).toBe(lab?.trials[1]?.id);

    await act(async () => fireEvent.keyDown(document, { key: 'Escape' }));
    expect(presented(container)).toHaveLength(0);
    expect(root(container).classList.contains('lk-lab--present')).toBe(false);
  });

  it('stays presenting on an Escape a focused widget took', async () => {
    const { container } = await mountLab();
    await act(async () => presentation?.enter());
    const widget = document.createElement('div');
    widget.addEventListener('keydown', (e) => e.preventDefault());
    document.body.append(widget);
    await act(async () => fireEvent.keyDown(widget, { key: 'Escape' }));
    expect(presented(container)).toHaveLength(1);
    widget.remove();
  });

  it('presents a trial added in the same handler as the enter', async () => {
    const { container } = await mountLab({ opening: [] });
    expect(lab?.trials).toHaveLength(0);
    await act(async () => {
      lab?.addTrial('Stub');
      presentation?.enter();
    });
    expect(presented(container)).toHaveLength(1);
  });

  it('does nothing in a lab with no trial to present', async () => {
    const { container } = await mountLab({ instruments: [] });
    await act(async () => presentation?.enter());
    expect(presentation?.active).toBe(false);
    expect(root(container).classList.contains('lk-lab--present')).toBe(false);
  });

  it('throws outside <Lab>', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderWithIcons(<Capture />)).toThrow(/inside <Lab>/);
  });
});
