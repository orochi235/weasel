import { LabContextProvider, type LabContextValue, type RenderContext, TrialIdContext } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Channel } from '../protocol/channel';
import type { FromFrame, ToFrame } from '../protocol/messages';
import { describeSchema } from '../protocol/schema';
import type { IndexEntry } from '../story/types';
import { createAnswerBook } from './answers';
import { type FramePool, FramePoolContext } from './framePool';
import { FrameView, type FrameViewProps } from './FrameView';
import { connectFrame, flush } from './labHarness';
import { reportFrameScroll, scrollOf } from './loupe/frameScroll';
import { type FrameReady, readyKey } from './readyKey';
import { StoryGlobalsContext } from './StoryGlobalsContext';
import { createTrialFrames, type TrialFrames, TrialFramesContext } from './trialFrames';

const persisted = vi.hoisted(() => ({ value: {} as Record<string, string> }));
vi.mock('./cssVars/useCssOverrides', () => ({ useCssOverrides: () => persisted.value }));

const entry: IndexEntry = { id: 'test-live--live', title: 'Test/Live', name: 'Live', exportName: 'Live', file: '/x.stories.tsx' };
const other: IndexEntry = { ...entry, id: 'test-live--other', name: 'Other', exportName: 'Other' };
const ready: FrameReady = {
  type: 'ready',
  schema: describeSchema(f.schema({ label: f.string('A'), size: f.number(1) })),
  layout: 'centered',
  viewport: null,
};
/** A frame host for trial `id`, holding a frame in its slot as FrameView's does. */
function frameHost(id: string): HTMLElement {
  const host = document.createElement('div');
  host.dataset.fgHost = id;
  host.appendChild(document.createElement('div')).className = 'fg-frame-slot';
  host.firstElementChild!.appendChild(document.createElement('iframe'));
  return host;
}

/** The trial's own frame host, whose scroll a copy follows. */
const main = frameHost('t1');
const COPY = { id: 't1~lens-a', main, globals: { mode: 'dark' }, args: { label: 'B' }, factor: { x: 2, y: 2 } } as const;

let frames: TrialFrames;
let mainSend: (msg: ToFrame) => void;
let lab: LabContextValue;
let pool: FramePool;
let trial: RenderContext<unknown, unknown>;
let setConfig: ReturnType<typeof vi.fn<(path: string, value: unknown) => void>>;
let onReady: ReturnType<typeof vi.fn<(entry: IndexEntry, ready: FrameReady) => void>>;
const answers = createAnswerBook();
const closers: (() => void)[] = [];

beforeEach(() => {
  frames = createTrialFrames();
  mainSend = vi.fn();
  frames.connect('t1', { send: mainSend, audit: () => Promise.resolve({ ok: false, message: 'none' }) });
  lab = { instruments: [{ name: entry.id }, { name: other.id }], swapTrial: vi.fn() } as unknown as LabContextValue;
  pool = { claim: vi.fn(() => null) } as unknown as FramePool;
  setConfig = vi.fn<(path: string, value: unknown) => void>();
  onReady = vi.fn<(entry: IndexEntry, ready: FrameReady) => void>();
  trial = {
    config: { label: 'A', size: 1, $globals: { mode: 'light' } },
    state: { count: 5 },
    setConfig,
    setState: vi.fn(),
  } as unknown as RenderContext<unknown, unknown>;
});

afterEach(() => {
  persisted.value = {};
  for (const close of closers.splice(0)) close();
  vi.restoreAllMocks();
});

type CopyProp = { readonly id: string; readonly main: HTMLElement; readonly globals: { readonly mode: string };
  readonly args: { readonly label: string }; readonly factor: { readonly x: number; readonly y: number } };

/** A copy of the trial `t1`'s isolated story, or with `null` the trial's own view, its frame's half of the protocol
 *  played by the test. */
async function mountCopy(copy: CopyProp | null = COPY, more: Partial<FrameViewProps> = {}): Promise<{
  frame: Channel<ToFrame, FromFrame>; sent: ToFrame[]; container: HTMLElement; rerender: (copy: CopyProp | null, view?: string) => void;
  unmount: () => void;
}> {
  const tree = (copy: CopyProp | null, view = 'first') => (
    <LabContextProvider value={lab}>
      <FramePoolContext.Provider value={pool}>
        <TrialFramesContext.Provider value={frames}>
          <TrialIdContext.Provider value="t1">
            <StoryGlobalsContext.Provider value={{ mode: 'light' }}>
              <FrameView
                key={view}
                entry={entry}
                frameUrl="/frame.html"
                answers={answers}
                onReady={onReady}
                descriptionKey={readyKey(ready)}
                ctx={trial}
                {...(copy ? { copy } : {})}
                {...more}
              />
            </StoryGlobalsContext.Provider>
          </TrialIdContext.Provider>
        </TrialFramesContext.Provider>
      </FramePoolContext.Provider>
    </LabContextProvider>
  );
  const { container, rerender, unmount } = render(tree(copy));
  const { frame, received } = connectFrame(container.querySelector('iframe.fg-frame-view') as HTMLIFrameElement);
  closers.push(() => frame.close());
  frame.send(ready);
  await flush();
  return { frame, sent: received, container, rerender: (next, view) => rerender(tree(next, view)), unmount };
}

describe('FrameView copy', () => {
  it('styles its host with the globals the framed story declares over the comparison’s, as its frame renders', async () => {
    const applyGlobals = vi.fn();
    await mountCopy({ ...COPY, globals: { mode: 'light' } }, { setup: { applyGlobals }, storyGlobals: { mode: 'dark' } });
    expect(applyGlobals).toHaveBeenLastCalledWith({ mode: 'dark' }, expect.anything());
  });

  it('loads its own frame and leaves the trial’s registry entry alone', async () => {
    const { container } = await mountCopy();
    const host = container.querySelector<HTMLElement>('.fg-frame-host')!;
    expect(host.dataset.fgHost).toBe('t1~lens-a');
    expect(host.hasAttribute('data-fg-copy')).toBe(true);
    expect(host.querySelector('iframe')?.getAttribute('src')).toBe(`/frame.html#${entry.id}`);
    expect(pool.claim).not.toHaveBeenCalled();
    expect(frames.get('t1').send).toBe(mainSend);
  });

  it('sends init with the comparison’s globals and args', async () => {
    const { sent } = await mountCopy();
    expect(sent[0]).toMatchObject({ type: 'init', globals: { mode: 'dark' }, config: { label: 'B' } });
    expect(sent[0]).toMatchObject({ config: { size: 1 }, state: { count: 5 } });
    expect(onReady).not.toHaveBeenCalled();
  });

  it('does not swap the trial when its story asks to open another', async () => {
    const { frame } = await mountCopy();
    frame.send({ type: 'open', id: other.id });
    await flush();
    expect(lab.swapTrial).not.toHaveBeenCalled();
  });

  it('tells its frame the page has rescaled it when the lens changes its factor', async () => {
    const { container, rerender } = await mountCopy();
    const win = container.querySelector<HTMLIFrameElement>('iframe.fg-frame-view')!.contentWindow!;
    const resized = vi.fn();
    win.addEventListener('resize', resized);
    rerender({ ...COPY, factor: { x: 3, y: 3 } });
    expect(resized).toHaveBeenCalledTimes(1);
    // An equal factor in a new object is no rescale; one axis changing alone is.
    rerender({ ...COPY, factor: { x: 3, y: 3 } });
    expect(resized).toHaveBeenCalledTimes(1);
    rerender({ ...COPY, factor: { x: 3, y: 1.5 } });
    expect(resized).toHaveBeenCalledTimes(2);
  });

  it('drops a write to an arg the comparison sets, and passes others to the trial', async () => {
    const { frame } = await mountCopy();
    frame.send({ type: 'setConfig', path: 'label', value: 'x' });
    frame.send({ type: 'setConfig', path: 'size', value: 3 });
    await flush();
    expect(setConfig.mock.calls).toEqual([['size', 3]]);
  });

  it('keeps the state its frame seeded from the trial, takes the trial’s once it has one, and passes on its story’s own writes', async () => {
    trial = { ...trial, state: null };
    const { frame, sent, rerender } = await mountCopy();
    frame.send({ type: 'setState', state: { count: 0 }, seq: 1, seed: true });
    await flush();
    expect(trial.setState).not.toHaveBeenCalled();
    trial = { ...trial, state: { count: 5 } };
    rerender(COPY);
    await flush();
    expect(sent.at(-1)).toEqual({ type: 'inputs', state: { count: 5 } });
    frame.send({ type: 'setState', state: { count: 6 }, seq: 2 });
    await flush();
    expect(trial.setState).toHaveBeenCalledWith({ count: 6 });
  });

  it('reports neither its vars nor its audits to the trial’s frame registry', async () => {
    const report = vi.spyOn(frames, 'report');
    const reportA11y = vi.spyOn(frames, 'reportA11y');
    const { frame } = await mountCopy();
    frame.send({ type: 'vars', vars: [] });
    frame.send({ type: 'a11y', id: 'a11y-1', ok: false, message: 'nope' });
    await flush();
    expect(report).not.toHaveBeenCalled();
    expect(reportA11y).not.toHaveBeenCalled();
    expect(frames.get('t1').vars).toEqual([]);
    expect(frames.get('t1').a11y).toBeNull();
  });

  it('scrolls its frame to where the trial’s stands once it has rendered, and again whenever that moves', async () => {
    reportFrameScroll(main, { left: 5, top: 410 });
    const { frame, sent } = await mountCopy();
    expect(sent.filter((m) => m.type === 'scroll')).toEqual([]);
    frame.send({ type: 'rendered' });
    await flush();
    expect(sent.filter((m) => m.type === 'scroll')).toEqual([{ type: 'scroll', left: 5, top: 410 }]);
    reportFrameScroll(main, { left: 0, top: 90 });
    await flush();
    expect(sent.filter((m) => m.type === 'scroll').at(-1)).toEqual({ type: 'scroll', left: 0, top: 90 });
  });

  it('reports nothing of where its own frame stands', async () => {
    const { frame, container } = await mountCopy();
    const host = container.querySelector<HTMLElement>('.fg-frame-host')!;
    const scrolled = vi.fn();
    host.addEventListener('scroll', scrolled);
    frame.send({ type: 'scroll', left: 0, top: 777 });
    await flush();
    expect(scrolled).not.toHaveBeenCalled();
    expect(scrollOf(host)).toEqual({ left: 0, top: 0 });
  });

  it('records no answers in the story’s answer book', async () => {
    const record = vi.spyOn(answers, 'record');
    const { frame } = await mountCopy();
    frame.send({ type: 'answers', answers: { configKey: '{}', hidden: ['label'], errors: {} } });
    await flush();
    expect(record).not.toHaveBeenCalled();
  });
});

describe('FrameView', () => {
  it('records where its frame says it stands, and fires scroll on its host', async () => {
    const { frame, container } = await mountCopy(null);
    const host = container.querySelector<HTMLElement>('.fg-frame-host')!;
    const scrolled = vi.fn();
    host.addEventListener('scroll', scrolled);
    frame.send({ type: 'scroll', left: 3, top: 250 });
    await flush();
    expect(scrollOf(host)).toEqual({ left: 3, top: 250 });
    expect(scrolled).toHaveBeenCalledTimes(1);
  });

  it('forgets where its frame stood once the frame is gone', async () => {
    const { frame, container, unmount } = await mountCopy(null);
    const iframe = container.querySelector('iframe')!;
    frame.send({ type: 'scroll', left: 3, top: 250 });
    await flush();
    unmount();
    await flush();
    // The same element, moved to a new host, starts its next document at the top.
    const next = frameHost('t1');
    next.querySelector('.fg-frame-slot')!.replaceChildren(iframe);
    expect(scrollOf(next)).toEqual({ left: 0, top: 0 });
  });

  it('keeps apart the positions of two frames showing the same trial id, as two workshops can', () => {
    const [one, two] = [frameHost('t1'), frameHost('t1')];
    reportFrameScroll(one, { left: 0, top: 300 });
    reportFrameScroll(two, { left: 4, top: 20 });
    expect(scrollOf(one)).toEqual({ left: 0, top: 300 });
    expect(scrollOf(two)).toEqual({ left: 4, top: 20 });
    // A frame moved to another host carries where it stood.
    const moved = frameHost('t1');
    moved.querySelector('.fg-frame-slot')!.replaceChildren(one.querySelector('iframe')!);
    expect(scrollOf(moved)).toEqual({ left: 0, top: 300 });
  });
});


it('settles an audit when the first render faults and accepts audits after recovery', async () => {
  const { frame, sent, rerender } = await mountCopy(null);
  const first = frames.get('t1').audit!();
  frame.send({ type: 'fault', phase: 'render', message: 'Theme failed' });
  await flush();
  expect(frames.get('t1').a11y).toEqual({ ok: false, message: 'Theme failed' });
  await expect(first).resolves.toEqual({ ok: false, message: 'Theme failed' });
  frame.send({ type: 'rendered' });
  await flush();
  expect(frames.get('t1').a11y).toEqual({ ok: false, message: 'Theme failed' });

  trial = { ...trial, config: { label: 'Recovered' } };
  rerender(null);
  await flush();
  expect(frames.get('t1').a11y).toBeNull();
  const second = frames.get('t1').audit!();
  await flush();
  const request = sent.find((message) => message.type === 'a11y.run');
  expect(request).toBeDefined();
  if (request) frame.send({ type: 'a11y', id: request.id, ok: false, message: 'Audit ran' });
  await expect(second).resolves.toEqual({ ok: false, message: 'Audit ran' });
});

describe('an audit of a story that has rendered', () => {
  const asks = (sent: readonly ToFrame[]) => sent.flatMap((m) => (m.type === 'a11y.run' ? [m.id] : []));
  async function mountRendered() {
    const mounted = await mountCopy(null);
    mounted.frame.send({ type: 'rendered' });
    await flush();
    return mounted;
  }

  it('fails while a later render’s fault stands, and is asked again once new input clears it', async () => {
    const { frame, sent, rerender } = await mountRendered();
    frame.send({ type: 'fault', phase: 'render', message: 'Bad knob', seq: 1 });
    await flush();
    await expect(frames.get('t1').audit!()).resolves.toEqual({ ok: false, message: 'Bad knob' });
    expect(asks(sent)).toEqual([]);

    trial = { ...trial, config: { label: 'Still bad' } };
    rerender(null);
    await flush();
    const audit = frames.get('t1').audit!();
    await flush();
    expect(asks(sent)).toHaveLength(1);
    frame.send({ type: 'fault', phase: 'render', message: 'Still bad', seq: 2 });
    await flush();
    await expect(audit).resolves.toEqual({ ok: false, message: 'Still bad' });
  });

  it('runs after an action’s throw, which leaves the story on screen', async () => {
    const { frame, sent } = await mountRendered();
    frame.send({ type: 'fault', phase: 'render', message: 'Action failed', action: 'go' });
    await flush();
    void frames.get('t1').audit!();
    await flush();
    expect(asks(sent)).toHaveLength(1);
  });

  it('keeps the fault that settled it when its own answer comes late', async () => {
    const { frame, sent } = await mountRendered();
    const audit = frames.get('t1').audit!();
    await flush();
    frame.send({ type: 'fault', phase: 'protocol', message: 'Wrong version' });
    frame.send({ type: 'a11y', id: asks(sent)[0]!, ok: false, message: 'Late' });
    await flush();
    await expect(audit).resolves.toEqual({ ok: false, message: 'Wrong version' });
    expect(frames.get('t1').a11y).toEqual({ ok: false, message: 'Wrong version' });
  });
});

it('runs an audit held for the first render when an action throws before that render is announced', async () => {
  const { frame, sent } = await mountCopy(null);
  void frames.get('t1').audit!();
  frame.send({ type: 'fault', phase: 'render', message: 'Action failed', action: 'go' });
  frame.send({ type: 'rendered' });
  await flush();
  expect(sent.filter((m) => m.type === 'a11y.run')).toHaveLength(1);
});

describe.each([['the trial’s own frame', null], ['a copy’s frame', COPY]] as const)('CSS overrides in %s', (_, copy) => {
  const setsOf = (sent: readonly ToFrame[]) => sent.flatMap((m) => (m.type === 'vars.set' ? [[m.name, m.value]] : []));

  it('follow the trial’s record, sending only what changed, whoever changed it', async () => {
    persisted.value = { '--a': 'red', '--b': 'blue' };
    const { sent, rerender } = await mountCopy(copy);
    expect(setsOf(sent)).toEqual([['--a', 'red'], ['--b', 'blue']]);

    persisted.value = { '--a': 'red', '--c': 'green' };
    rerender(copy);
    await flush();
    expect(setsOf(sent).slice(2)).toEqual([['--b', null], ['--c', 'green']]);

    persisted.value = { ...persisted.value };
    rerender(copy);
    await flush();
    expect(setsOf(sent)).toHaveLength(4);
  });
});

it('keeps a render fault after an override is sent, which is no render input', async () => {
  const { frame, sent, container, rerender } = await mountCopy(null);
  frame.send({ type: 'rendered' });
  await flush();
  persisted.value = { '--a': 'red' };
  rerender(null);
  await flush();
  expect(sent.at(-1)).toEqual({ type: 'vars.set', name: '--a', value: 'red' });
  frame.send({ type: 'fault', phase: 'render', message: 'Threw', seq: 1 });
  await flush();
  expect(container.querySelector('.fg-fault__message')?.textContent).toBe('Threw');
});

it('sends a frame taken over from the view before it the overrides changed by then', async () => {
  const proto = Element.prototype as Element & { moveBefore?: (node: Node, child: Node | null) => void };
  proto.moveBefore = function (this: Element, node, child) {
    this.insertBefore(node, child);
  };
  closers.push(() => Reflect.deleteProperty(proto, 'moveBefore'));
  persisted.value = { '--a': 'red', '--b': 'blue' };
  const { sent, container, rerender } = await mountCopy(null);
  const iframe = container.querySelector('iframe.fg-frame-view');
  const before = sent.length;
  persisted.value = { '--b': 'green' };
  rerender(null, 'second');
  await flush();
  expect(container.querySelector('iframe.fg-frame-view')).toBe(iframe);
  expect(sent.slice(before)).toEqual([{ type: 'vars.set', name: '--a', value: null }, { type: 'vars.set', name: '--b', value: 'green' }]);
});
