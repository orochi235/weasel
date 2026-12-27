import { act, render } from '@testing-library/react';
import { type ClockHandle, createClock } from '@weasel-js/clock';
import { TrialIdContext } from '@weasel-js/labkit';
import { StrictMode, useContext, useLayoutEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type CaptureTrials, createRevision, LoupeCaptureContext, LoupeTrialsContext } from './captureContext';
import { CaptureInputs, LoupeProvider } from './CaptureInputs';
import type { LabConditions } from './conditions';
import { NO_STORY } from './capturePayload';
import { closed, endpoint, hosts, request, settle, shown, stubBitmaps } from './pixels.fixture';
import { LENS_REST_MS } from '@weasel-js/labkit/loupe';
import type { PixelsSource } from './pixelsSource';
import { usePixelsSource } from './usePixelsSource';

// jsdom: hit testing and decoding are the fixture's stand-ins, and `data-shown` stands in for the canvas's pixels.

beforeEach(() => {
  stubBitmaps();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  lab.clock = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

// The clock of the trial `CaptureInputs` stands in, which a lab gives it.
const lab = vi.hoisted(() => ({ clock: null as ClockHandle | null }));
vi.mock('@weasel-js/labkit', async (actual) => ({
  ...(await actual<typeof import('@weasel-js/labkit')>()),
  useTrialClockHandle: () => lab.clock,
}));

const LAB: { current: LabConditions } = { current: { labValues: {}, mode: 'light', declarations: {}, modeGlobal: 'mode' } };

function Probe({ onSource, onTrials }: { onSource: (s: PixelsSource | null) => void; onTrials: (t: CaptureTrials) => void }) {
  const source = usePixelsSource(LAB);
  const capture = useContext(LoupeCaptureContext);
  useLayoutEffect(() => {
    onSource(source);
    if (capture) onTrials(capture.trials);
  });
  return null;
}

it('keeps the trial published and its last image up while a knob change is recaptured', async () => {
  hosts();
  const { fetch, posts } = endpoint();
  vi.stubGlobal('fetch', fetch);
  const got: { source: PixelsSource | null; trials: CaptureTrials | null } = { source: null, trials: null };
  const entry = { id: 'ui-a--b' };
  const revision = createRevision();
  const tree = (label: string) => (
    <LoupeProvider captureBase="/" revision={revision}>
      <Probe onSource={(s) => (got.source = s)} onTrials={(t) => (got.trials = t)} />
      <TrialIdContext.Provider value="trial-a">
        <CaptureInputs entry={entry} layout="padded" config={{ label }} state={null} />
      </TrialIdContext.Provider>
    </LoupeProvider>
  );
  const { rerender } = render(tree('Go'));
  const slot = document.createElement('div');
  const handle = got.source!.attach(slot, request(50));
  await settle();
  expect(posts.map((p) => p.body.config)).toEqual([{ label: 'Go' }]);
  posts[0]!.answer();
  await settle();
  expect(shown(slot)).toBe(true);

  // Every moment the trial is missing from the registry, a lens would say it shows no story.
  const gaps: boolean[] = [];
  const trials = got.trials!;
  trials.subscribe(() => gaps.push(trials.get('trial-a') === null));
  act(() => rerender(tree('Stop')));
  expect(gaps).not.toContain(true);
  expect(slot.textContent).not.toContain(NO_STORY);
  expect(shown(slot)).toBe(true);

  await act(() => vi.advanceTimersByTimeAsync(LENS_REST_MS));
  expect(posts.map((p) => p.body.config)).toEqual([{ label: 'Go' }, { label: 'Stop' }]);
  expect(shown(slot)).toBe(true);
  posts[1]!.answer();
  await settle();
  expect(shown(slot)).toBe(true);
  expect(slot.textContent).toBe('');
  handle.detach();
});

it('builds the Pixels source from the capture context as it is now, not as it first was', () => {
  const got: { source: PixelsSource | null } = { source: null };
  const tree = (captureBase: string | undefined) => (
    <LoupeProvider captureBase={captureBase}>
      <Probe onSource={(s) => (got.source = s)} onTrials={() => {}} />
    </LoupeProvider>
  );
  const { rerender } = render(tree(undefined));
  expect(got.source).toBeNull();
  rerender(tree('/'));
  expect(got.source).not.toBeNull();
  const first = got.source;
  rerender(tree('/'));
  expect(got.source).toBe(first);
  rerender(tree('/other/'));
  expect(got.source).not.toBe(first);
});

describe('lets go of the captures a source holds once the hook is done with it', () => {
  /** Mounts the hook over one trial and answers its source, and what stops or replaces it. */
  async function mounted(strict = false) {
    const { posts, fetch } = endpoint();
    vi.stubGlobal('fetch', fetch);
    hosts();
    const listening = new Set<() => void>();
    const revision = { get: () => 0, subscribe: (fn: () => void) => (listening.add(fn), () => void listening.delete(fn)) };
    const got: { source: PixelsSource | null } = { source: null };
    const entry = { id: 'ui-a--b' };
    const config = {};
    const tree = (captureBase: string) => {
      const provider = (
        <LoupeProvider captureBase={captureBase} revision={revision}>
          <Probe onSource={(s) => (got.source = s)} onTrials={() => {}} />
          <TrialIdContext.Provider value="trial-a">
            <CaptureInputs entry={entry} layout="padded" config={config} state={null} />
          </TrialIdContext.Provider>
        </LoupeProvider>
      );
      return strict ? <StrictMode>{provider}</StrictMode> : provider;
    };
    const { rerender, unmount } = render(tree('/'));
    return { source: got.source!, posts, listening, replace: () => rerender(tree('/other/')), unmount };
  }

  it.each(['replace', 'unmount'] as const)('on %s, with one held and one on its way', async (how) => {
    const at = await mounted();
    const held = at.source.capture!(request(50));
    await settle();
    at.posts[0]!.answer();
    await held;
    const late = at.source.capture!({ ...request(50), dpr: 2 });
    await settle();
    expect(at.posts).toHaveLength(2);
    expect(at.listening.size).toBe(1);

    at[how]();
    expect(closed).toEqual(['png ui-a--b #1']);
    expect(at.listening.size).toBe(0);
    at.posts[1]!.answer();
    // Who asked still reads it, and it is closed after their turn.
    expect(await late).toHaveProperty('bitmap');
    await vi.advanceTimersByTimeAsync(0);
    expect(closed).toEqual(['png ui-a--b #1', 'png ui-a--b #2']);
    expect(at.listening.size).toBe(0);
  });

  it('and captures again when strict mode uses the same source after', async () => {
    const { source, posts, listening } = await mounted(true);
    const got = source.capture!(request(50));
    await settle();
    posts[0]!.answer();
    expect(await got).toHaveProperty('bitmap');
    expect(closed).toEqual([]);
    expect(listening.size).toBe(1);
  });
});

it('keeps a trial published through a change of capture base or revision', () => {
  const got: { trials: CaptureTrials | null } = { trials: null };
  const entry = { id: 'ui-a--b' };
  const config = { label: 'Go' };
  const tree = (captureBase: string, revision = createRevision()) => (
    <LoupeProvider captureBase={captureBase} revision={revision}>
      <Probe onSource={() => {}} onTrials={(t) => (got.trials = t)} />
      <TrialIdContext.Provider value="trial-a">
        <CaptureInputs entry={entry} layout="padded" config={config} state={null} />
      </TrialIdContext.Provider>
    </LoupeProvider>
  );
  const { rerender } = render(tree('/'));
  const trials = got.trials!;
  const gaps: boolean[] = [];
  trials.subscribe(() => gaps.push(trials.get('trial-a') === null));
  rerender(tree('/other/'));
  rerender(tree('/other/', createRevision()));
  expect(gaps).not.toContain(true);
  expect(trials.get('trial-a')).not.toBeNull();
});

it('captures the frame a paused story is scrubbed to under a still lens, and none while it plays', async () => {
  hosts();
  const { fetch, posts } = endpoint();
  vi.stubGlobal('fetch', fetch);
  const got: { source: PixelsSource | null } = { source: null };
  const handle = createClock({ duration: 1000 });
  const { clock } = handle;
  lab.clock = handle;
  const entry = { id: 'ui-a--b' };
  const config = {};
  const { unmount } = render(
    <LoupeProvider captureBase="/">
      <Probe onSource={(s) => (got.source = s)} onTrials={() => {}} />
      <TrialIdContext.Provider value="trial-a">
        <CaptureInputs entry={entry} layout="padded" config={config} state={null} timed />
      </TrialIdContext.Provider>
    </LoupeProvider>,
  );
  const lens = got.source!.attach(document.createElement('div'), request(50));
  const answered = async () => {
    await vi.advanceTimersByTimeAsync(LENS_REST_MS);
    posts.at(-1)!.answer();
    await settle();
    return posts.map((p) => p.body.playhead);
  };
  expect(await answered()).toEqual([0]);
  clock.seek(400);
  expect(await answered()).toEqual([0, 400]);

  // Playing is one change of its own, and the frames after it are none.
  clock.rate = 1;
  expect(await answered()).toEqual([0, 400, null]);
  clock.sync(0);
  clock.sync(100);
  clock.sync(200);
  expect(await answered()).toEqual([0, 400, null]);
  clock.rate = 0;
  expect(await answered()).toEqual([0, 400, null, 600]);

  lens.detach();
  unmount();
  clock.seek(100);
  await vi.advanceTimersByTimeAsync(LENS_REST_MS);
  expect(posts).toHaveLength(4);
});

function TrialsProbe({ onTrials }: { onTrials: (t: CaptureTrials | null) => void }) {
  onTrials(useContext(LoupeTrialsContext));
  return null;
}

it("publishes a trial and the globals its story declares with no capture base, for the lenses' compare menu", () => {
  const got: { trials: CaptureTrials | null } = { trials: null };
  render(
    <LoupeProvider>
      <TrialsProbe onTrials={(t) => (got.trials = t)} />
      <TrialIdContext.Provider value="trial-a">
        <CaptureInputs entry={{ id: 'ui-a--b' }} layout="padded" config={{}} state={null} storyGlobals={{ mode: 'dark' }} />
      </TrialIdContext.Provider>
    </LoupeProvider>,
  );
  expect(got.trials?.get('trial-a')?.storyGlobals).toEqual({ mode: 'dark' });
});

it("republishes a timed trial when its paused playhead moves, or it pauses or plays, and for no frame played", () => {
  const got: { trials: CaptureTrials | null } = { trials: null };
  const handle = createClock({ duration: 1000 });
  handle.clock.rate = 0;
  lab.clock = handle;
  const { unmount } = render(
    <LoupeProvider>
      <TrialsProbe onTrials={(t) => (got.trials = t)} />
      <TrialIdContext.Provider value="trial-a">
        <CaptureInputs entry={{ id: 'ui-a--b' }} layout="padded" config={{}} state={null} timed />
      </TrialIdContext.Provider>
    </LoupeProvider>,
  );
  const trials = got.trials!;
  const { clock } = handle;
  const heard: (number | null | undefined)[] = [];
  trials.subscribe(() => heard.push(trials.get('trial-a')?.playhead()));
  clock.seek(400);
  expect(heard).toEqual([400]);
  clock.rate = 1;
  expect(heard).toEqual([400, null]);
  clock.sync(0);
  clock.sync(100);
  clock.sync(200);
  expect(heard).toEqual([400, null]);
  clock.rate = 0;
  expect(heard).toEqual([400, null, 600]);
  unmount();
  heard.length = 0;
  clock.seek(0);
  expect(heard).toEqual([]);
});
