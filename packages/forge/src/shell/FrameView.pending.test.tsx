import { LabContext, type LabContextValue, type RenderContext, TrialIdContext } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { act, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { describeSchema } from '../protocol/schema';
import type { IndexEntry } from '../story/types';
import { createAnswerBook } from './answers';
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
  for (const close of closers.splice(0)) close();
  vi.restoreAllMocks();
});

const lab = { instruments: [{ name: entry.id }], swapTrial: () => {} } as unknown as LabContextValue;
const ctx = { config: { label: 'A' }, state: null, setConfig: () => {}, setState: () => {} } as unknown as RenderContext<unknown, unknown>;

function tree(generation: number) {
  return (
    <LabContext.Provider value={lab}>
      <TrialFramesContext.Provider value={frames}>
        <TrialIdContext.Provider value="t1">
          <StoryGlobalsContext.Provider value={{}}>
            <FrameView
              entry={entry}
              frameUrl="/frame.html"
              answers={answers}
              onReady={() => {}}
              descriptionKey={readyKey(ready)}
              ctx={ctx}
              generation={generation}
            />
          </StoryGlobalsContext.Provider>
        </TrialIdContext.Provider>
      </TrialFramesContext.Provider>
    </LabContext.Provider>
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
