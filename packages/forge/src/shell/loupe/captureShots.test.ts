import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { type LensCapture, LENS_REST_MS } from '@weasel-js/labkit/loupe';
import { STORY_CHANGED } from './captureShots';
import { type Bitmap, closed, endpoint, hosts, payload, request, revisions, settle, shown, stubBitmaps } from './pixels.fixture';
import { createPixelsSource } from './pixelsSource';
import type { TrialHit } from './trialAt';

const payloadFor = (hit: TrialHit) => payload(`story-of-${hit.trialId}`);
const from = (got: LensCapture | { reason: string }) => ((got as LensCapture).bitmap as unknown as Bitmap).from;

beforeEach(() => {
  stubBitmaps();
  vi.useFakeTimers();
  hosts();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

async function lensWaiting() {
  const { fetch, posts } = endpoint();
  const rev = revisions();
  const source = createPixelsSource({ base: '/', payloadFor, fetch, ...rev });
  const slot = document.createElement('div');
  const handle = source.attach(slot, request(50));
  await settle();
  expect(posts).toHaveLength(1);
  return { source, slot, handle, posts, rev };
}

it('takes one capture for a lens and its pixel grid asking for the same image, whichever asks first', async () => {
  const { source, slot, handle, posts } = await lensWaiting();
  const grid = source.capture!(request(50));
  posts[0]!.answer();
  expect(from(await grid)).toBe('png story-of-trial-a #1');
  expect(shown(slot)).toBe(true);

  // The grid asks first for the next trial, and the lens joins it without waiting out its rest.
  const next = source.capture!(request(150));
  handle.update(request(150));
  await settle();
  posts[1]!.answer();
  expect(from(await next)).toBe('png story-of-trial-b #2');
  await vi.advanceTimersByTimeAsync(LENS_REST_MS * 2);
  expect(posts).toHaveLength(2);
  expect(closed).toEqual(['png story-of-trial-a #1']);
  handle.detach();
  expect(closed).toEqual(['png story-of-trial-a #1', 'png story-of-trial-b #2']);
});

it('shows a capture of the same payload on the side a lens toggles to, taken or on its way, with no other', async () => {
  const { slot, handle, posts } = await lensWaiting();
  handle.update({ ...request(50), conditions: { kind: 'custom', dpr: 1 } });
  posts[0]!.answer();
  await settle();
  expect(shown(slot)).toBe(true);
  handle.update(request(50));
  await vi.advanceTimersByTimeAsync(LENS_REST_MS * 2);
  expect(posts).toHaveLength(1);
  expect(closed).toEqual([]);
  handle.detach();
});

it('closes a capture two callers wait on once: at a story edit, or after their turn once the lens is gone', async () => {
  const edited = await lensWaiting();
  const stale = edited.source.capture!(request(50));
  edited.rev.bump();
  edited.posts[0]!.answer();
  expect(await stale).toEqual({ reason: STORY_CHANGED });
  expect(closed).toEqual(['png story-of-trial-a #1']);
  edited.handle.detach();

  closed.length = 0;
  const left = await lensWaiting();
  const reading = left.source.capture!(request(50));
  await settle();
  left.handle.detach();
  left.posts[0]!.answer();
  expect(from(await reading)).toBe('png story-of-trial-a #1');
  expect(closed).toEqual([]);
  await vi.advanceTimersByTimeAsync(0);
  expect(closed).toEqual(['png story-of-trial-a #1']);
});

it('says over a lens why its capture was refused, though the source still answers as available, and asks again', async () => {
  let refuse: () => void = () => {};
  let posts = 0;
  const fetch = (async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return Response.json({ available: true });
    posts += 1;
    return new Promise<Response>((resolve) => {
      refuse = () => resolve(Response.json({ reason: 'restarting' }, { status: 503 }));
    });
  }) as typeof globalThis.fetch;
  const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
  const slot = document.createElement('div');
  const handle = source.attach(slot, request(50));
  // A status ask that goes out after the capture, and answers first.
  await vi.advanceTimersByTimeAsync(0);
  source.subscribe(() => {});
  await vi.waitFor(() => expect(source.status()).toBe(true));
  refuse();
  await vi.waitFor(() => expect(slot.textContent).toBe('Pixels unavailable: the capture was refused'));
  expect(source.status()).toBe(true);
  handle.update(request(60));
  await vi.advanceTimersByTimeAsync(LENS_REST_MS);
  expect(posts).toBe(2);
  handle.detach();
});
