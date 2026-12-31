import { describe, expect, it, vi } from 'vitest';
import { createScene } from '../../../core/scene/scene';
import { asNodeId, type RectPose } from '../../../core/scene/types';
import { startSceneRenderWorker } from './startSceneRenderWorker';
import type { ToWorker } from '../wire/protocol';
import { fakeWorker } from '../testing/fakeWorker';
import { answerImage } from '../wire/workerImages';
import { oneStamp } from '../animations/animationStamp';

vi.mock('../wire/workerImages', () => ({ answerImage: vi.fn() }));

const canvas = () => ({ transferControlToOffscreen: () => ({}) }) as unknown as HTMLCanvasElement;
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
/** Every frame carries the page's time. */
const AT = { time: expect.any(Number) };

function start() {
  const scene = createScene<object, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [{ id: asNodeId('a'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 5, height: 5 }, data: {} }],
  });
  const w = fakeWorker();
  const client = startSceneRenderWorker(w.worker, canvas(), { scene, view: VIEW, width: 10, height: 10, dpr: 1 });
  /** The worker painted the last frame it was sent, and took in every animator call it carried. */
  const drawn = () => {
    const last = frames(w.posted).at(-1)!;
    w.answer({ type: 'drawn', id: last.id, ...(last.animations ? { taken: last.animations.at(-1)!.n } : {}) });
  };
  return { scene, client, drawn, ...w };
}

const frames = (posted: ToWorker[]) => posted.filter((m): m is Extract<ToWorker, { type: 'frame' }> => m.type === 'frame');
const ID = expect.any(Number);

describe('startSceneRenderWorker', () => {
  it('answers what waits on a worker that never started, and what is asked of it after', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { client, fail } = start();
    const rect = { x: 0, y: 0, width: 1, height: 1 };
    const waiting = client.readIds(rect);
    const shot = client.snapshot();
    fail();
    expect(await waiting).toBeNull();
    expect(await shot).toBeNull();
    expect(await client.readIds(rect)).toBeNull();
    warn.mockRestore();
  });

  it('hands the canvas over first, then sends a whole first frame', () => {
    const { client, posted } = start();
    expect(posted[0]).toMatchObject({ type: 'init', width: 10, height: 10, dpr: 1 });
    client.sync();
    expect(frames(posted)[0]).toMatchObject({ scene: { reset: expect.anything() }, view: VIEW, size: { width: 10, height: 10, dpr: 1 } });
  });

  it('holds a frame while one is in flight, and asks again once it lands', () => {
    const { scene, client, posted, drawn } = start();
    const due = vi.fn();
    client.subscribe(due);
    client.sync();
    scene.setPose(asNodeId('a'), { x: 3, y: 0, width: 5, height: 5 });
    due.mockClear();
    client.sync();
    expect(frames(posted)).toHaveLength(1);
    drawn();
    expect(due).toHaveBeenCalledTimes(1);
    client.sync();
    const second = frames(posted)[1]!;
    expect(second).toEqual({ type: 'frame', id: ID, at: AT, scene: { nodes: [expect.objectContaining({ id: 'a' })] } });
  });

  it('sends only the time when only the worker asked for a frame', () => {
    const { client, posted, answer, drawn } = start();
    client.sync();
    drawn();
    answer({ type: 'dirty' });
    client.sync();
    expect(frames(posted)[1]).toEqual({ type: 'frame', id: ID, at: AT });
  });

  it('stops the worker on dispose and syncs nothing after', () => {
    const { client, terminate, posted } = start();
    client.dispose();
    expect(terminate).toHaveBeenCalled();
    expect(client.sync()).toBe(false);
    expect(frames(posted)).toHaveLength(0);
  });
});

describe('startSceneRenderWorker, beside the scene', () => {
  it('sends scroll offsets when they change, and only the alphas that changed', () => {
    const { scene, client, posted, drawn } = start();
    let dim = 1;
    client.update({ alphaFor: (id) => (id === 'a' ? dim : 1) });
    client.sync();
    expect(frames(posted)[0]).not.toHaveProperty('alpha');
    drawn();
    dim = 0.25;
    scene.scroll.set(asNodeId('a'), { x: 4, y: 0 });
    client.sync();
    expect(frames(posted)[1]).toMatchObject({ alpha: [['a', 0.25]], scroll: [{ id: 'a', x: 4, y: 0 }] });
    drawn();
    client.sync();
    expect(frames(posted)[2]).toEqual({ type: 'frame', id: ID, at: AT });
  });
});

describe('startSceneRenderWorker, the worker animator', () => {
  it('sends animator calls and the frame time with the next frame, and a followed clock in its place', () => {
    const { scene, client, posted, drawn } = start();
    const due = vi.fn();
    client.subscribe(due);
    const fade = client.animator.play('fade', { to: 1 });
    fade.setTimeScale(2);
    expect(due).toHaveBeenCalled();
    client.resumed();
    client.sync();
    const first = frames(posted)[0]!;
    // Made while the frame loop was away, the calls count as made when it came back.
    const back = first.animations![0]!.at;
    expect(first).toMatchObject({
      at: { time: expect.any(Number) },
      animations: [
        { n: 1, at: back, resumed: true },
        { n: 2, at: back, op: { op: 'play', id: fade.id, key: 'fade', params: { to: 1 } } },
        { n: 3, at: back, op: { op: 'scale', id: fade.id, scale: 2 } },
      ],
    });
    drawn();
    const listeners: (() => void)[] = [];
    const clock = {
      clock: { elapsed: 250, rate: 0, subscribe: (fn: () => void) => { listeners.push(fn); return () => {}; } },
      onFrame: () => () => {},
    };
    client.update({ clock });
    due.mockClear();
    for (const fn of listeners) fn();
    expect(due).toHaveBeenCalled();
    client.sync();
    // The time the last frame stood at was on the page's timeline, not the clock's.
    expect(frames(posted)[1]).toEqual({
      type: 'frame', id: ID, at: { elapsed: 250, rate: 0 }, animations: [{ n: 4, at: { elapsed: 250, rate: 0 }, resumed: true }],
    });
    drawn();
    // A seek made while the page's frames were away still plays.
    client.resumed();
    client.sync();
    expect(frames(posted).at(-1)).toEqual({ type: 'frame', id: ID, at: { elapsed: 250, rate: 0 } });
    drawn();
    client.update({ clock: undefined });
    client.sync();
    expect(frames(posted).at(-1)).toEqual({ type: 'frame', id: ID, at: AT, animations: [{ n: 5, at: AT, resumed: true }] });
    void scene;
  });

  it('restamps and folds unsent state calls when the page loop resumes', () => {
    const { client, posted } = start();
    const now = vi.spyOn(performance, 'now');
    now.mockReturnValue(10);
    client.animator.pause();
    now.mockReturnValue(20);
    client.animator.resume();
    now.mockReturnValue(30);
    client.resumed();
    client.sync();
    expect(frames(posted).at(-1)!.animations).toEqual([
      { n: 1, at: { time: 30 }, resumed: true },
      { n: 2, at: { time: 30 }, op: { op: 'resumeAll' } },
    ]);
    now.mockRestore();
  });

  it('folds unsent animator calls made at the same time', () => {
    const { client, posted } = start();
    oneStamp(() => {
      for (let i = 0; i < 100; i++) {
        client.animator.play('pulse').cancel();
        client.animator.setTimeScale(i);
      }
    });
    client.sync();
    expect(frames(posted).at(-1)!.animations).toEqual([{ n: 1, at: AT, op: { op: 'scaleAll', scale: 99 } }]);
  });

  it('sends an animator call again with each frame until the worker says it took it, and never folds into it', () => {
    vi.useFakeTimers();
    try {
      const { client, posted, answer, drawn } = start();
      answer({ type: 'ready' });
      /** The worker is busy, not dead: it answers the ping a timeout sends. */
      const wait = () => {
        vi.advanceTimersByTime(10_000);
        const ping = posted.filter((m) => m.type === 'ping').at(-1);
        if (ping) answer({ type: 'pong', id: ping.id, painting: true });
      };
      client.animator.pause();
      client.sync();
      const pause = { n: 1, at: AT, op: { op: 'pauseAll' } };
      expect(frames(posted)[0]!.animations).toEqual([pause]);
      // Lost on the way, or its answer lost on the way back: the timeout sends it again, ahead of what came since.
      client.animator.resume();
      wait();
      client.sync();
      const resume = { n: 2, at: AT, op: { op: 'resumeAll' } };
      expect(frames(posted)[1]!.animations).toEqual([pause, resume]);
      // The first frame lands late, having taken the pause in: only the resume goes again.
      answer({ type: 'drawn', id: frames(posted)[0]!.id, taken: 1 });
      wait();
      client.sync();
      expect(frames(posted)[2]!.animations).toEqual([resume]);
      drawn();
      client.sync();
      expect(frames(posted)[3]!.animations).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it('stamps a call made inside oneStamp with the time the first call there read, on every client', () => {
    const a = start();
    const b = start();
    let t = 100;
    const now = vi.spyOn(performance, 'now').mockImplementation(() => t++);
    oneStamp(() => { a.client.animator.play('fade'); b.client.animator.play('fade'); });
    now.mockRestore();
    a.client.sync();
    b.client.sync();
    expect(frames(a.posted)[0]!.animations![0]!.at).toEqual({ time: 100 });
    expect(frames(b.posted)[0]!.animations![0]!.at).toEqual({ time: 100 });
  });

  it('posts an image answer the page has at once, and stops a pending one on dispose', () => {
    const { client, posted, answer } = start();
    vi.mocked(answerImage).mockImplementationOnce((req, reply) => {
      reply({ type: 'image', id: req.id, src: req.src, error: 'gone' });
      return () => {};
    });
    answer({ type: 'image', id: 1, src: 'a.svg' });
    expect(posted.at(-1)).toEqual({ type: 'image', id: 1, src: 'a.svg', error: 'gone' });
    const stop = vi.fn();
    vi.mocked(answerImage).mockImplementationOnce(() => stop);
    answer({ type: 'image', id: 2, src: 'b.svg' });
    client.dispose();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('ignores what the worker says after dispose', () => {
    const { client, answer } = start();
    const due = vi.fn();
    client.subscribe(due);
    client.dispose();
    vi.mocked(answerImage).mockClear();
    answer({ type: 'image', id: 1, src: 'late.svg' });
    answer({ type: 'dirty' });
    client.animator.play('fade').cancel();
    expect(answerImage).not.toHaveBeenCalled();
    expect(due).not.toHaveBeenCalled();
  });

  it('watches no scene it is handed after dispose', () => {
    const { client } = start();
    const due = vi.fn();
    client.subscribe(due);
    client.dispose();
    const other = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    client.update({ scene: other });
    other.add({ id: asNodeId('b'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} });
    expect(due).not.toHaveBeenCalled();
  });

  it('leaves out of a frame each value the worker cannot receive, warning once for each, and sends the rest', () => {
    const { scene, client, posted, worker } = start();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const postMessage = worker.postMessage.bind(worker);
    worker.postMessage = (m: ToWorker) => {
      structuredClone(m);
      postMessage(m);
    };
    scene.update(asNodeId('a'), { data: { fill: 'red', onTap: () => {} } });
    client.update({ extraCommands: [] });
    expect(client.sync()).toBe(true);
    expect(frames(posted)).toHaveLength(1);
    const [first] = frames(posted);
    expect(first).toMatchObject({ scene: { reset: expect.anything() }, view: VIEW, extraCommands: [] });
    expect(JSON.stringify(first!.scene)).toContain('"fill":"red"');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![1]).toMatch(/onTap$/);
    client.sync();
    expect(frames(posted)).toHaveLength(1);
    worker.postMessage = postMessage;
    warn.mockRestore();
  });

  it('sends the whole frame again, and asks for it, after one that could not be sent at all', () => {
    const { client, posted, worker } = start();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const due = vi.fn();
    client.subscribe(due);
    vi.mocked(worker.postMessage).mockImplementationOnce(() => { throw new Error('gone'); });
    client.animator.setTimeScale(2);
    due.mockClear();
    expect(client.sync()).toBe(true);
    expect(frames(posted)).toHaveLength(0);
    expect(due).toHaveBeenCalledTimes(1);
    client.sync();
    expect(frames(posted)[0]).toMatchObject({ scene: { reset: expect.anything() }, view: VIEW, animations: [{ n: 1, op: { op: 'scaleAll', scale: 2 } }] });
    warn.mockRestore();
  });

  it('warns once for each different failure the worker reports, not once for its life', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { answer } = start();
    answer({ type: 'error', message: 'no animation registered as "a"' });
    answer({ type: 'error', message: 'no animation registered as "a"' });
    answer({ type: 'error', message: 'no animation registered as "b"' });
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenLastCalledWith(expect.any(String), 'no animation registered as "b"');
    warn.mockRestore();
  });
});
