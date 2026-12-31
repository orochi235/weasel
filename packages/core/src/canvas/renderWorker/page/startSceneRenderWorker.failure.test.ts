import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScene } from '../../../core/scene/scene';
import type { Scene } from '../../../core/scene/types';
import { startSceneRenderWorker } from './startSceneRenderWorker';
import type { RenderWorkerOptions } from './workerHealth';
import type { ToWorker } from '../wire/protocol';
import { countSubscriptions, fakeCanvas, fakeWorker } from '../testing/fakeWorker';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const RECT = { x: 0, y: 0, width: 1, height: 1 };
const frames = (posted: ToWorker[]) => posted.filter((m): m is Extract<ToWorker, { type: 'frame' }> => m.type === 'frame');

function start(options: RenderWorkerOptions = { timeout: 1000 }) {
  const scene = createScene({ systemLayers: [{ id: 'main' }] }) as unknown as Scene<unknown, string, unknown>;
  const live = countSubscriptions(scene);
  const w = fakeWorker();
  const client = startSceneRenderWorker(w.worker, fakeCanvas(), { scene, view: VIEW, width: 10, height: 10, dpr: 1 }, options);
  const statusChanged = vi.fn();
  client.subscribeStatus(statusChanged);
  const lastFrame = () => frames(w.posted).at(-1)!;
  return { scene, client, live, statusChanged, lastFrame, ...w };
}

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { warn.mockRestore(); vi.useRealTimers(); });

describe('a render worker that errs after it started', () => {
  it.each([
    ['raises an error', (w: ReturnType<typeof start>) => w.fail()],
    ['sends a message that cannot be read', (w: ReturnType<typeof start>) => w.garble()],
  ])('answers what waited as missing when it %s, and paints later frames', async (_, err) => {
    const w = start();
    w.answer({ type: 'ready' });
    w.client.sync();
    const lost = w.lastFrame();
    const shot = w.client.snapshot();
    const ids = w.client.readIds(RECT);
    const due = vi.fn();
    w.client.subscribe(due);
    err(w);
    expect(await shot).toBeNull();
    expect(await ids).toBeNull();
    expect(due).toHaveBeenCalled();
    expect(w.client.status).toEqual({ state: 'running' });
    expect(w.client.sync()).toBe(true);
    expect(w.lastFrame()).toMatchObject({ scene: { reset: expect.anything() } });
    // The lost frame's answer, arriving late, does not stand for the one now in flight.
    w.answer({ type: 'drawn', id: lost.id });
    w.client.sync();
    expect(frames(w.posted)).toHaveLength(2);
    w.answer({ type: 'drawn', id: w.lastFrame().id });
    w.client.sync();
    expect(frames(w.posted)).toHaveLength(3);
    expect(w.terminate).not.toHaveBeenCalled();
  });

  it('sends everything next after a frame the worker answered as lost, without asking for one itself', () => {
    const w = start();
    w.answer({ type: 'ready' });
    w.client.sync();
    const due = vi.fn();
    w.client.subscribe(due);
    w.answer({ type: 'drawn', id: w.lastFrame().id, lost: true });
    expect(due).not.toHaveBeenCalled();
    w.client.sync();
    expect(frames(w.posted)).toHaveLength(2);
    expect(w.lastFrame()).toMatchObject({ scene: { reset: expect.anything() }, view: VIEW, size: expect.anything() });
  });

  it('ignores a lost answer that arrives after its frame timed out', () => {
    vi.useFakeTimers();
    const w = start();
    w.answer({ type: 'ready' });
    w.client.sync();
    const late = w.lastFrame();
    vi.advanceTimersByTime(1000);
    w.client.sync();
    expect(w.lastFrame()).toMatchObject({ scene: { reset: expect.anything() } });
    w.answer({ type: 'drawn', id: late.id, lost: true });
    w.answer({ type: 'drawn', id: w.lastFrame().id });
    w.client.sync();
    expect(frames(w.posted)).toHaveLength(3);
    expect(w.lastFrame().scene).toBeUndefined();
  });

  it('delivers timing only to the call that sent the acknowledged frame', () => {
    vi.useFakeTimers();
    const w = start();
    w.answer({ type: 'ready' });
    w.client.update({ timed: true });
    const late = vi.fn();
    const held = vi.fn();
    const matched = vi.fn();
    const timing = { drawCalls: 10, buildMs: 1, dispatchMs: 2 };
    w.client.sync(late);
    const first = w.lastFrame().id;
    w.client.sync(held);
    expect(w.lastFrame().id).toBe(first);
    vi.advanceTimersByTime(1000);
    w.client.sync(matched);
    const second = w.lastFrame().id;
    w.answer({ type: 'drawn', id: first, timing });
    expect(late).not.toHaveBeenCalled();
    expect(held).not.toHaveBeenCalled();
    expect(matched).not.toHaveBeenCalled();
    w.answer({ type: 'drawn', id: second, timing });
    expect(matched).toHaveBeenCalledExactlyOnceWith(timing);

    const lost = vi.fn();
    w.client.sync(lost);
    w.answer({ type: 'drawn', id: w.lastFrame().id, lost: true, timing });
    expect(lost).not.toHaveBeenCalled();
  });

  it('remembers a bounded number of the warnings it gave', () => {
    const w = start();
    w.answer({ type: 'ready' });
    for (let i = 0; i < 101; i++) w.answer({ type: 'error', message: `no animation registered as "k${i}"` });
    expect(warn).toHaveBeenCalledTimes(101);
    w.answer({ type: 'error', message: 'no animation registered as "k100"' });
    expect(warn).toHaveBeenCalledTimes(101);
    w.answer({ type: 'error', message: 'no animation registered as "k0"' });
    expect(warn).toHaveBeenCalledTimes(102);
  });

  it('only warns of an error it reports and answered for', async () => {
    const w = start();
    w.answer({ type: 'ready' });
    const ids = w.client.readIds(RECT);
    w.answer({ type: 'error', message: 'no animation registered as "a"' });
    expect(w.client.status).toEqual({ state: 'running' });
    w.answer({ type: 'ids', id: 1, ids: null });
    expect(await ids).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('a render worker that fails for good', () => {
  it.each([
    ['its module never ran', 'startup', (w: ReturnType<typeof start>) => w.fail('SyntaxError')],
    ['it cannot open a context', 'init', (w: ReturnType<typeof start>) => w.answer({ type: 'error', message: 'no webgl2', fatal: true })],
  ])('when %s, says why, answers what waited, and lets go of the worker and the scene', async (_, reason, err) => {
    const w = start();
    w.client.sync();
    const shot = w.client.snapshot();
    err(w);
    expect(w.client.status).toEqual({ state: 'failed', failure: { reason, message: expect.any(String) } });
    expect(w.statusChanged).toHaveBeenCalledTimes(1);
    expect(await shot).toBeNull();
    expect(await w.client.readIds(RECT)).toBeNull();
    expect(w.terminate).toHaveBeenCalledTimes(1);
    expect(w.live()).toBe(0);
    expect(w.client.sync()).toBe(false);
    w.client.dispose();
    expect(w.terminate).toHaveBeenCalledTimes(1);
    expect(w.client.status.state).toBe('failed');
  });

  it('is ready once the worker says so', () => {
    const w = start();
    expect(w.client.status).toEqual({ state: 'starting' });
    w.answer({ type: 'ready' });
    expect(w.client.status).toEqual({ state: 'running' });
    expect(w.statusChanged).toHaveBeenCalledTimes(1);
  });
});

describe('a render worker that stops answering', () => {
  it('settles a request at the timeout, pings, and fails when the ping goes unanswered too', async () => {
    vi.useFakeTimers();
    const w = start();
    w.answer({ type: 'ready' });
    w.client.sync();
    const shot = w.client.snapshot();
    vi.advanceTimersByTime(1000);
    expect(await shot).toBeNull();
    const ping = w.posted.at(-1)!;
    expect(ping).toEqual({ type: 'ping', id: expect.any(Number) });
    // The lost frame's ack no longer holds frames back.
    expect(w.client.sync()).toBe(true);
    expect(frames(w.posted)).toHaveLength(2);
    expect(w.client.status.state).toBe('running');
    vi.advanceTimersByTime(1000);
    expect(w.client.status).toEqual({ state: 'failed', failure: { reason: 'unresponsive', message: expect.any(String) } });
    expect(w.terminate).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps a busy worker that answers the ping', () => {
    vi.useFakeTimers();
    const w = start();
    w.answer({ type: 'ready' });
    void w.client.snapshot();
    vi.advanceTimersByTime(1000);
    const ping = w.posted.at(-1) as Extract<ToWorker, { type: 'ping' }>;
    w.answer({ type: 'pong', id: ping.id, painting: true });
    vi.advanceTimersByTime(5000);
    expect(w.client.status.state).toBe('running');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('waits forever with an infinite timeout', () => {
    vi.useFakeTimers();
    const w = start({ timeout: Infinity });
    w.client.sync();
    void w.client.snapshot();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('disposing a render worker', () => {
  it('answers what waited, clears its timers, and says it is disposed', async () => {
    vi.useFakeTimers();
    const w = start();
    w.client.sync();
    const shot = w.client.snapshot();
    const ids = w.client.readIds(RECT);
    w.client.dispose();
    expect(await shot).toBeNull();
    expect(await ids).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    expect(w.client.status).toEqual({ state: 'disposed' });
    expect(w.live()).toBe(0);
    w.fail();
    expect(w.client.status).toEqual({ state: 'disposed' });
  });

  it('takes its listeners off the worker, keeping one that closes a snapshot landing late', () => {
    const w = start();
    w.answer({ type: 'ready' });
    void w.client.snapshot();
    const id = (w.posted.at(-1) as Extract<ToWorker, { type: 'snapshot' }>).id;
    w.client.dispose();
    expect(w.listeners()).toBe(1);
    const bitmap = { close: vi.fn() } as unknown as ImageBitmap;
    w.answer({ type: 'snapshot', id, bitmap });
    expect(bitmap.close).toHaveBeenCalledTimes(1);
  });

  it('takes its listeners off the worker when it fails', () => {
    const w = start();
    w.answer({ type: 'error', message: 'no webgl2', fatal: true });
    expect(w.client.status.state).toBe('failed');
    expect(w.listeners()).toBe(1);
  });
});

describe('a render worker that never says it is ready', () => {
  it('pings once init goes unanswered for the timeout, and fails when the ping does too', () => {
    vi.useFakeTimers();
    const w = start();
    vi.advanceTimersByTime(1000);
    expect(w.posted.at(-1)).toEqual({ type: 'ping', id: expect.any(Number) });
    expect(w.client.status.state).toBe('starting');
    vi.advanceTimersByTime(1000);
    expect(w.client.status).toMatchObject({ state: 'failed', failure: { reason: 'unresponsive' } });
    expect(w.terminate).toHaveBeenCalled();
  });

  it('keeps a slow worker that says it is ready while its ping waits behind a long first frame', () => {
    vi.useFakeTimers();
    const w = start();
    vi.advanceTimersByTime(1000);
    expect(w.posted.at(-1)).toEqual({ type: 'ping', id: expect.any(Number) });
    w.client.sync();
    w.answer({ type: 'ready' });
    // The first frame keeps its own deadline, and only its own lapse pings again.
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(1500);
    expect(w.client.status.state).toBe('running');
  });

  it('runs once the ping is answered by a worker holding the canvas, its ready lost', () => {
    vi.useFakeTimers();
    const w = start();
    w.garble();
    vi.advanceTimersByTime(1000);
    const ping = w.posted.at(-1) as Extract<ToWorker, { type: 'ping' }>;
    w.answer({ type: 'pong', id: ping.id, painting: true });
    expect(w.client.status.state).toBe('running');
    vi.advanceTimersByTime(5000);
    expect(w.client.status.state).toBe('running');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('fails as init when the ping is answered by a worker that never took the canvas', () => {
    vi.useFakeTimers();
    const w = start();
    vi.advanceTimersByTime(1000);
    const ping = w.posted.at(-1) as Extract<ToWorker, { type: 'ping' }>;
    w.answer({ type: 'pong', id: ping.id, painting: false });
    expect(w.client.status).toMatchObject({ state: 'failed', failure: { reason: 'init' } });
    expect(w.terminate).toHaveBeenCalled();
  });

  it('asks nothing of a worker that says it is ready in time', () => {
    vi.useFakeTimers();
    const w = start();
    w.answer({ type: 'ready' });
    expect(vi.getTimerCount()).toBe(0);
  });
});
