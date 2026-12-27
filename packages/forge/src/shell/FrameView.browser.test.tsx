import '@weasel-js/labkit/styles.css';
import './shell.css';
import { Lab, useLabContext, type LabContextValue } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { FromFrame } from '../protocol/messages';
import { connectFrame, createAnswerBook, describeSchema, flush, storyInstrument } from '@weasel-js/forge/testing/shell';
import type { IndexEntry } from '../story/types';
import { StoryGlobalsContext } from '@weasel-js/forge/shell';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

/** Hands `set` the lab around it, on each render. */
function CaptureLab({ set }: { set: (lab: LabContextValue) => void }) {
  set(useLabContext());
  return null;
}

// The stubbed-observer test in storyInstrument.test.tsx proves the reload; this one proves a real scroll triggers it.

afterEach(() => {
  cleanup();
  window.scrollTo(0, 0);
});

const entry: IndexEntry = { id: 't--far', title: 'T', name: 'Far', exportName: 'Far', file: '/t.stories.tsx' };
const ready: Extract<FromFrame, { type: 'ready' }> = {
  type: 'ready',
  schema: describeSchema(f.schema({ label: f.string('clicks') })),
  layout: 'centered',
  viewport: null,
};
const SPACER = 4000;

test('a trial scrolled far out of view drops its frame, and on return reloads it with its config and state', async () => {
  await page.viewport(1000, 700);
  let lab: LabContextValue | null = null;
  // about:blank stands in for the frame document: the test plays its half of the protocol.
  const instrument = storyInstrument({ entry, ready, answers: createAnswerBook(), frameUrl: 'about:blank', onReady: () => {} });
  renderWithIcons(
    <StoryGlobalsContext.Provider value={{}}>
      <div style={{ height: SPACER }} />
      <div style={{ width: 900, height: 600 }}>
        <Lab instruments={[instrument]}>
          <CaptureLab set={(value) => { lab = value; }} />
        </Lab>
      </div>
    </StoryGlobalsContext.Provider>,
  );
  window.scrollTo(0, SPACER);
  const frames = () => document.querySelectorAll('iframe.fg-frame-view');
  await expect.poll(() => frames().length).toBe(1);
  const first = connectFrame(frames()[0] as HTMLIFrameElement);
  first.frame.send(ready);
  await flush();
  first.frame.send({ type: 'setConfig', path: 'label', value: 'renamed' });
  first.frame.send({ type: 'setState', state: { n: 3 }, seq: 1 });
  await flush();
  expect(lab!.trials[0]?.state).toEqual({ n: 3 });

  window.scrollTo(0, 0);
  await expect.poll(() => frames().length).toBe(0);

  window.scrollTo(0, SPACER);
  await expect.poll(() => frames().length).toBe(1);
  const back = connectFrame(frames()[0] as HTMLIFrameElement);
  back.frame.send(ready);
  await flush();
  expect(back.received).toEqual([{ type: 'init', config: { label: 'renamed' }, state: { n: 3 }, globals: {} }]);
  first.frame.close();
  back.frame.close();
});

test('a frame that follows a link out of its story says so', async () => {
  await page.viewport(1000, 700);
  const instrument = storyInstrument({ entry, ready, answers: createAnswerBook(), frameUrl: 'about:blank', onReady: () => {} });
  renderWithIcons(
    <StoryGlobalsContext.Provider value={{}}>
      <div style={{ width: 900, height: 600 }}>
        <Lab instruments={[instrument]} />
      </div>
    </StoryGlobalsContext.Provider>,
  );
  await expect.poll(() => document.querySelectorAll('iframe.fg-frame-view').length).toBe(1);
  const iframe = document.querySelector('iframe.fg-frame-view') as HTMLIFrameElement;
  const { frame } = connectFrame(iframe);
  frame.send(ready);
  frame.send({ type: 'rendered' });
  await flush();
  expect(document.querySelector('.fg-fault')).toBeNull();
  iframe.contentWindow!.location.href = 'data:text/html,elsewhere';
  await expect.poll(() => document.querySelector('.fg-fault')?.textContent).toBe('The frame left its story');
  frame.close();
});
