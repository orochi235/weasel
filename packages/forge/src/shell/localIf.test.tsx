/**
 * A CSF argType's `if` on an arg the story keeps in its frame: each trial's control shows and hides by its own
 * story's args, in the document and in a frame.
 */
import { createMemoryAdapter, Lab, useLabContext, type LabContextValue, TrialIdContext } from '@weasel-js/labkit';
import type { LensSourceRequest } from '@weasel-js/labkit/loupe';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { act, fireEvent, waitFor, within } from '@testing-library/react';
import { useContext } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useArgs } from '../csf/shims/preview-api';
import { stableStringify } from '../protocol/messages';
import { describeSchema } from '../protocol/schema';
import { loadCsfModule } from '../csf/loadCsfModule';
import type { IndexEntry, LoadedStory } from '../story/types';
import { connectFrame, flush, installResizeObserver } from './labHarness';
import { type ForgeComparison, resolveComparison } from './loupe/conditions';
import { createLiveLenses, LiveLensesContext } from './loupe/liveLenses';
import { createLiveSource } from './loupe/liveSource';
import { useStoryRegistry } from './useStoryRegistry';

/** Hands `set` the lab around it, on each render. */
function CaptureLab({ set }: { set: (lab: LabContextValue) => void }) {
  set(useLabContext());
  return null;
}

installResizeObserver();

const entry: IndexEntry = { id: 'ui-gated--a', title: 'ui/Gated', name: 'A', exportName: 'A', file: '/g.stories.tsx' };
const isolated: IndexEntry = { ...entry, isolate: 'uses 100vh' };

const module = {
  default: {
    title: 'ui/Gated',
    args: { mode: 'full', label: 'x' },
    argTypes: { label: { control: 'text', if: { arg: 'mode', exists: true } } },
    parameters: { forge: { timeline: (args: Record<string, unknown>) => ('mode' in args ? null : { duration: 1000 }) } },
  },
  A: {
    render: function Gated() {
      const [args, updateArgs, resetArgs] = useArgs();
      const trial = useContext(TrialIdContext);
      return (
        <>
          <output data-testid="mode" data-trial={trial}>{String(args.mode)}</output>
          <button type="button" onClick={() => updateArgs({ mode: undefined })}>clear</button>
          <button type="button" onClick={() => resetArgs()}>reset</button>
        </>
      );
    },
  },
};

const options = { frameUrl: '/frame.html', importers: { [entry.file]: () => Promise.resolve(module) } };

let storage = createMemoryAdapter();
let lab: LabContextValue | null = null;
let lenses = createLiveLenses();

function Registry({ of }: { of: IndexEntry }) {
  const registry = useStoryRegistry([of], options);
  return (
    <LiveLensesContext.Provider value={lenses}>
      <Lab instruments={registry.instruments} opening={[of.id]} storage={storage} storageKey="local-if">
        <CaptureLab set={(value) => { lab = value; }} />
      </Lab>
    </LiveLensesContext.Provider>
  );
}

const ids = () => (lab?.trials ?? []).map((t) => t.id);
const root = (id: string) => document.querySelector<HTMLElement>(`.lk-trial[data-trial-id="${id}"]`)!;
const trial = (id: string) => within(root(id));
/** The control, which shares its name with nothing the story draws. */
const label = (id: string) => trial(id).queryByLabelText('Label');

beforeEach(() => {
  lab = null;
  storage = createMemoryAdapter();
  lenses = createLiveLenses();
});

describe('in the document', () => {
  const open = async () => {
    renderWithIcons(<Registry of={entry} />);
    await waitFor(() => expect(ids().map((id) => Boolean(label(id)))).toEqual([true]), { timeout: 15_000 });
    return ids()[0]!;
  };
  const press = (id: string, name: string) => fireEvent.click(trial(id).getByRole('button', { name }));

  it('hides the control when its story clears the arg, and shows it again on resetArgs', async () => {
    const id = await open();
    press(id, 'clear');
    expect(trial(id).getByTestId('mode').textContent).toBe('undefined');
    expect(label(id)).toBeNull();
    press(id, 'reset');
    expect(label(id)).toBeTruthy();
  });

  it('shows the control again once config moves past the value the arg was cleared over, and after undoing that', async () => {
    const id = await open();
    press(id, 'clear');
    expect(label(id)).toBeNull();
    fireEvent.change(trial(id).getByLabelText('Mode'), { target: { value: 'slim' } });
    fireEvent.blur(trial(id).getByLabelText('Mode'));
    await waitFor(() => expect(trial(id).getByTestId('mode').textContent).toBe('slim'));
    expect(label(id)).toBeTruthy();
    fireEvent.click(trial(id).getByRole('button', { name: /^Undo\b/ }));
    await waitFor(() => expect(trial(id).getByTestId('mode').textContent).toBe('full'));
    expect(label(id)).toBeTruthy();
  });

  it('keeps two trials apart, at one config, and one’s answer when the other closes', async () => {
    const a = await open();
    act(() => lab?.addTrial(entry.id));
    const b = ids().find((id) => id !== a)!;
    await waitFor(() => expect(trial(b).getByTestId('mode')).toBeTruthy());
    press(a, 'clear');
    expect([label(a), Boolean(label(b))]).toEqual([null, true]);
    press(b, 'clear');
    expect(label(b)).toBeNull();
    press(a, 'reset');
    expect([Boolean(label(a)), label(b)]).toEqual([true, null]);
    act(() => lab?.closeTrial(a));
    expect(label(b)).toBeNull();
  });

  it('gives a trial the timeline of its own args', async () => {
    const a = await open();
    act(() => lab?.addTrial(entry.id));
    const b = ids().find((id) => id !== a)!;
    await waitFor(() => expect(trial(b).getByTestId('mode')).toBeTruthy());
    const transport = (id: string) => root(id).querySelector('.fg-transport');
    expect(transport(a)).toBeNull();
    press(a, 'clear');
    await waitFor(() => expect(transport(a)).not.toBeNull());
    expect(transport(b)).toBeNull();
  });

  describe('under a Live lens', () => {
    let slot: HTMLElement;
    beforeEach(() => {
      slot = document.body.appendChild(document.createElement('div'));
      document.elementsFromPoint = () => [document.querySelector('[data-fg-host]')!, document.body];
    });
    afterEach(() => slot.remove());

    it('takes no answer from the copy’s args', async () => {
      const id = await open();
      const source = createLiveSource(lenses, resolveComparison, () => ({
        base: {},
        ctx: { declarations: {}, modeGlobal: 'mode', prefersDark: false, labMode: 'light' },
      }));
      const request: LensSourceRequest<ForgeComparison> = {
        lensId: 'a', reticle: { x: 1, y: 1 }, factor: 4, size: { width: 160, height: 160 }, slotScale: { x: 1, y: 1 }, conditions: null, dpr: 1,
      };
      let detach = () => {};
      act(() => {
        detach = source.attach(slot, request).detach;
      });
      const copy = within(slot);
      fireEvent.click(await copy.findByRole('button', { name: 'clear' }));
      expect(copy.getByTestId('mode').textContent).toBe('undefined');
      expect(label(id)).toBeTruthy();

      press(id, 'clear');
      expect(label(id)).toBeNull();
      act(() => detach());
      expect(label(id)).toBeNull();
    });
  });
});

describe('in a frame', () => {
  const [story] = loadCsfModule(module, entry.title) as [LoadedStory];
  const ready = { type: 'ready', schema: describeSchema(story.config), layout: 'centered', viewport: null } as const;
  const key = stableStringify(story.config.defaults());

  it('keeps two trials’ answers apart at one config, and follows each as its frame answers again', async () => {
    renderWithIcons(<Registry of={isolated} />);
    await waitFor(() => expect(ids()).toHaveLength(1));
    const a = ids()[0]!;
    const frameOf = (id: string) => connectFrame(root(id).querySelector('iframe.fg-frame-view') as HTMLIFrameElement).frame;
    const frameA = frameOf(a);
    frameA.send(ready);
    await flush();
    act(() => lab?.addTrial(isolated.id));
    const b = ids().find((id) => id !== a)!;
    const frameB = frameOf(b);
    frameB.send(ready);
    await flush();
    const answer = (frame: typeof frameA, hidden: string[]) => {
      frame.send({ type: 'answers', answers: { configKey: key, hidden, errors: {} } });
      return flush();
    };
    await answer(frameA, []);
    await answer(frameB, []);
    expect([Boolean(label(a)), Boolean(label(b))]).toEqual([true, true]);
    await answer(frameA, ['label']);
    expect([label(a), Boolean(label(b))]).toEqual([null, true]);
    await answer(frameB, ['label']);
    await answer(frameA, []);
    expect([Boolean(label(a)), label(b)]).toEqual([true, null]);
    frameA.close();
    frameB.close();
  });
});
