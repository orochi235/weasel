import { LabContextProvider, type LabContextValue, type RenderContext, TrialIdContext } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeSchema } from '../protocol/schema';
import type { IndexEntry } from '../story/types';
import { createAnswerBook } from './answers';
import { createFrameActions, type FrameActions } from './frameActions';
import { HELLO_TIMEOUT_MS } from './framePool';
import { FrameView } from './FrameView';
import { connectFrame, flush } from './labHarness';
import { type FrameReady, readyKey } from './readyKey';
import { StoryGlobalsContext } from './StoryGlobalsContext';
import { createTrialFrames, TrialFramesContext } from './trialFrames';

const entry: IndexEntry = { id: 'test-pending--live', title: 'Test/Pending', name: 'Live', exportName: 'Live', file: '/x.stories.tsx' };
const ready: FrameReady = {
  type: 'ready',
  schema: describeSchema(f.schema({ label: f.string('A') })),
  layout: 'centered',
  viewport: null,
};
const closers: (() => void)[] = [];

afterEach(() => {
  vi.useRealTimers();
  for (const close of closers.splice(0)) close();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const lab = { instruments: [{ name: entry.id }], swapTrial: () => {} } as unknown as LabContextValue;
const ctx = { config: { label: 'A' }, state: null, setConfig: () => {}, setState: () => {} } as unknown as RenderContext<unknown, unknown>;

function tree(generation: number, actions?: FrameActions, descriptionKey: string | null = readyKey(ready), key = 0) {
  return (
    <LabContextProvider value={lab}>
      <TrialFramesContext.Provider value={frames}>
        <TrialIdContext.Provider value="t1">
          <StoryGlobalsContext.Provider value={{}}>
            <FrameView
              key={key}
              entry={entry}
              frameUrl="/frame.html"
              answers={answers}
              onReady={() => {}}
              descriptionKey={descriptionKey}
              ctx={ctx}
              generation={generation}
              {...(actions ? { actions } : {})}
            />
          </StoryGlobalsContext.Provider>
        </TrialIdContext.Provider>
      </TrialFramesContext.Provider>
    </LabContextProvider>
  );
}
const frames = createTrialFrames();
const answers = createAnswerBook();

const iframeOf = (container: HTMLElement) => container.querySelector<HTMLIFrameElement>('iframe.fg-frame-view')!;

it('keeps a reloaded story’s new frame hidden from the moment it mounts until it renders', async () => {
  const view = render(tree(0));
  const firstFrame = iframeOf(view.container);
  const first = connectFrame(firstFrame);
  closers.push(() => first.frame.close());
  first.frame.send(ready);
  await flush();
  first.frame.send({ type: 'rendered' });
  await flush();
  expect(iframeOf(view.container).hasAttribute('data-pending')).toBe(false);

  // Every time the attribute leaves a frame, before that frame's story has rendered.
  const removals: Element[] = [];
  const note = (records: MutationRecord[]) => {
    for (const r of records) if (r.attributeName === 'data-pending' && r.oldValue !== null) removals.push(r.target as Element);
  };
  const watch = new MutationObserver(note);
  watch.observe(view.container, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['data-pending'] });
  act(() => view.rerender(tree(1)));
  const next = iframeOf(view.container);
  expect(next).not.toBe(firstFrame);
  expect(next.hasAttribute('data-pending')).toBe(true);
  const second = connectFrame(next);
  closers.push(() => second.frame.close());
  second.frame.send(ready);
  await flush();
  expect(next.hasAttribute('data-pending')).toBe(true);
  note(watch.takeRecords());
  expect(removals.filter((el) => el === next)).toEqual([]);
  second.frame.send({ type: 'rendered' });
  await flush();
  expect(next.hasAttribute('data-pending')).toBe(false);
  watch.disconnect();
  view.unmount();
});

describe('a story action pressed before its frame can take it', () => {
  const press = (actions: FrameActions) => actions.run('fire', { setConfig: ctx.setConfig } as never);
  const types = (received: { type: string }[]) => received.map((m) => m.type);

  it('is sent right after the frame’s init, while it starts up', async () => {
    const actions = createFrameActions();
    const view = render(tree(0, actions));
    press(actions);
    const { frame, received } = connectFrame(iframeOf(view.container));
    closers.push(() => frame.close());
    press(actions);
    frame.send(ready);
    await flush();
    expect(received).toEqual([expect.objectContaining({ type: 'init' }), { type: 'action', path: 'fire' }, { type: 'action', path: 'fire' }]);
    press(actions);
    await flush();
    expect(types(received)).toEqual(['init', 'action', 'action', 'action']);
    view.unmount();
  });

  it('sends a held press once when another view takes over a ready frame', async () => {
    const actions = createFrameActions();
    const view = render(tree(0, actions, null));
    const iframe = iframeOf(view.container);
    const { frame, received } = connectFrame(iframe);
    closers.push(() => frame.close(), () => view.unmount());
    const original = Object.getOwnPropertyDescriptor(Element.prototype, 'moveBefore');
    Object.defineProperty(Element.prototype, 'moveBefore', {
      configurable: true,
      value(this: Element, node: Node, before: Node | null) { this.insertBefore(node, before); },
    });
    closers.push(() => {
      if (original) Object.defineProperty(Element.prototype, 'moveBefore', original);
      else Reflect.deleteProperty(Element.prototype, 'moveBefore');
    });
    frame.send(ready);
    await flush();
    press(actions);
    expect(received).toEqual([]);
    view.rerender(tree(0, actions, readyKey(ready), 1));
    await flush();
    expect(iframeOf(view.container)).toBe(iframe);
    expect(types(received)).toEqual(['init', 'action']);
  });

  it('is sent to the new frame once a reload has it started', async () => {
    const actions = createFrameActions();
    const view = render(tree(0, actions));
    const first = connectFrame(iframeOf(view.container));
    closers.push(() => first.frame.close());
    first.frame.send(ready);
    await flush();
    act(() => view.rerender(tree(1, actions)));
    press(actions);
    const second = connectFrame(iframeOf(view.container));
    closers.push(() => second.frame.close());
    second.frame.send(ready);
    await flush();
    expect(types(first.received)).toEqual(['init']);
    expect(second.received.at(-1)).toEqual({ type: 'action', path: 'fire' });
    expect(types(second.received)).toEqual(['init', 'action']);
    view.unmount();
  });

  it('is sent to the frame its trial brings up on coming back into view', async () => {
    const observers: { cb: IntersectionObserverCallback; targets: Element[] }[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        cb: IntersectionObserverCallback;
        targets: Element[] = [];
        constructor(cb: IntersectionObserverCallback) {
          this.cb = cb;
          observers.push(this);
        }
        observe(target: Element) {
          this.targets.push(target);
        }
        unobserve() {}
        disconnect() {
          this.targets = [];
        }
      },
    );
    const setInView = (isIntersecting: boolean) =>
      act(() => {
        for (const o of observers) o.cb(o.targets.map((target) => ({ target, isIntersecting }) as IntersectionObserverEntry), o as never);
      });
    const actions = createFrameActions();
    const view = render(tree(0, actions));
    const first = connectFrame(iframeOf(view.container));
    closers.push(() => first.frame.close());
    first.frame.send(ready);
    await flush();
    setInView(false);
    expect(view.container.querySelector('iframe')).toBeNull();
    press(actions);
    setInView(true);
    const back = connectFrame(iframeOf(view.container));
    closers.push(() => back.frame.close());
    back.frame.send(ready);
    await flush();
    expect(types(first.received)).toEqual(['init']);
    expect(types(back.received)).toEqual(['init', 'action']);
    view.unmount();
  });

  it('is dropped when made on a frame that faulted before its story rendered', async () => {
    const actions = createFrameActions();
    const view = render(tree(0, actions));
    const first = connectFrame(iframeOf(view.container));
    closers.push(() => first.frame.close());
    first.frame.send({ type: 'fault', phase: 'import', message: 'no module' });
    await flush();
    press(actions);
    act(() => view.rerender(tree(1, actions)));
    const second = connectFrame(iframeOf(view.container));
    closers.push(() => second.frame.close());
    second.frame.send(ready);
    await flush();
    expect(types(second.received)).toEqual(['init']);
    view.unmount();
  });

  it('is dropped once its frame has never said hello', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const actions = createFrameActions();
    const view = render(tree(0, actions));
    press(actions);
    act(() => void vi.advanceTimersByTime(HELLO_TIMEOUT_MS));
    vi.useRealTimers();
    press(actions);
    act(() => view.rerender(tree(1, actions)));
    const { frame, received } = connectFrame(iframeOf(view.container));
    closers.push(() => frame.close());
    frame.send(ready);
    await flush();
    expect(types(received)).toEqual(['init']);
    view.unmount();
  });
});

describe('a frame whose document changes under its story', () => {
  // jsdom navigates no frame here, so the test swaps the document the iframe names and fires its load.
  const navigate = (iframe: HTMLIFrameElement, document: Document | null) =>
    Object.defineProperty(iframe, 'contentDocument', { value: document, configurable: true });
  const load = (iframe: HTMLIFrameElement) => act(() => void iframe.dispatchEvent(new Event('load')));
  const faultOf = (container: HTMLElement) => container.querySelector('.fg-fault__message')?.textContent ?? null;

  async function mountRendered() {
    const view = render(tree(0));
    const iframe = iframeOf(view.container);
    const first = connectFrame(iframe);
    closers.push(() => first.frame.close(), () => view.unmount());
    first.frame.send(ready);
    first.frame.send({ type: 'rendered' });
    await flush();
    return { view, iframe, frame: first.frame };
  }

  it.each([['a page of this origin', () => document.implementation.createHTMLDocument()], ['one it cannot read', () => null]])(
    'faults and settles a running audit when it goes to %s',
    async (_, next) => {
      const { view, iframe } = await mountRendered();
      const retained = frames.get('t1').audit!;
      const audit = retained();
      navigate(iframe, next());
      load(iframe);
      await expect(audit).resolves.toEqual({ ok: false, message: 'The frame went away' });
      expect(faultOf(view.container)).toBe('The frame left its story');
      expect(frames.get('t1').audit).toBeNull();
      await expect(retained()).resolves.toEqual({ ok: false, message: 'The frame went away' });
    },
  );

  it('shows a dismissible action notice while the story is still usable', async () => {
    const { view, frame } = await mountRendered();
    frame.send({ type: 'fault', phase: 'render', action: 'fire', message: 'Action failed' });
    await flush();
    expect(faultOf(view.container)).toBeNull();
    const notice = view.container.querySelector('.fg-action-fault')!;
    expect(notice.textContent).toContain('Action failed');
    act(() => notice.querySelector('button')!.click());
    expect(view.container.querySelector('.fg-action-fault')).toBeNull();
  });

  it('keeps the render fault and the audit result after an earlier action rejects', async () => {
    const { view, frame } = await mountRendered();
    frame.send({ type: 'fault', phase: 'render', seq: 1, message: 'Render failed' });
    frame.send({ type: 'fault', phase: 'render', action: 'fire', message: 'Action failed' });
    await flush();
    expect(faultOf(view.container)).toBe('Render failed');
    await expect(frames.get('t1').audit!()).resolves.toEqual({ ok: false, message: 'Render failed' });
  });

  it('keeps its link through its own document’s load', async () => {
    const { view, iframe } = await mountRendered();
    load(iframe);
    expect(faultOf(view.container)).toBeNull();
    expect(frames.get('t1').audit).not.toBeNull();
  });

  it.each([['before', true], ['after', false]])('takes a reloaded story whose hello comes %s its load', async (_, helloFirst) => {
    const { view, iframe } = await mountRendered();
    navigate(iframe, document.implementation.createHTMLDocument());
    if (!helloFirst) load(iframe);
    const second = connectFrame(iframe);
    closers.push(() => second.frame.close());
    if (helloFirst) load(iframe);
    if (helloFirst) expect(faultOf(view.container)).toBeNull();
    second.frame.send(ready);
    await flush();
    expect(faultOf(view.container)).toBeNull();
    expect(second.received.map((m) => m.type)).toEqual(['init']);
  });
});
