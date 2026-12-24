import { onTestFinished } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAnimator } from '../../../useAnimator';
import { createElementTarget } from '../../../elementTarget';
import { lerp } from '@weasel-js/geom';

type Frame = Record<string, string | number>;

/**
 * `Element.animate`'s timing as the Web Animations spec has it, on a timeline the test moves:
 * enough to read where a browser would show a handed-off run. jsdom has no `animate` at all.
 */
export class FakeAnimation {
  canceled = false;
  onfinish: (() => void) | null = null;
  private done = false;
  private rate = 1;
  private start: number | null = null;
  private hold: number | null = 0;
  constructor(readonly keyframes: Frame[], readonly duration: number, private readonly timeline: { now: number }) {}
  get playbackRate(): number { return this.rate; }
  set playbackRate(r: number) {
    const t = this.currentTime;
    this.rate = r;
    if (this.hold === null) this.start = this.timeline.now - t / r;
  }
  get startTime(): number | null { return this.start; }
  set startTime(t: number | null) {
    this.start = t;
    if (t !== null) this.hold = null;
  }
  get currentTime(): number {
    if (this.hold !== null) return this.hold;
    return (this.timeline.now - this.start!) * this.rate;
  }
  set currentTime(t: number) {
    if (this.hold !== null) this.hold = t;
    else this.start = this.timeline.now - t / this.rate;
  }
  get paused(): boolean { return this.hold !== null; }
  pause(): void { this.hold = this.currentTime; }
  cancel(): void { this.canceled = true; }

  /** Fires `finish` as its current time passes its end, or its start played backward: again
   *  after it is placed back short of them. */
  advance(): void {
    if (this.canceled || this.hold !== null) return;
    const t = this.currentTime;
    const done = (this.rate > 0 && t >= this.duration) || (this.rate < 0 && t <= 0);
    if (done && !this.done) this.onfinish?.();
    this.done = done;
  }

  /** The `translateX` its keyframes show at its current time, as a browser blends them. */
  shownX(): number {
    const t = Math.min(this.duration, Math.max(0, this.currentTime)) / this.duration;
    const ks = this.keyframes;
    let i = 0;
    while (i < ks.length - 2 && Number(ks[i + 1]!.offset) < t) i++;
    const x = (k: Frame): number => Number(/translateX\((-?[\d.e+-]+)px\)/.exec(String(k.transform))![1]);
    const o0 = Number(ks[i]!.offset);
    const o1 = Number(ks[i + 1]!.offset);
    return lerp(x(ks[i]!), x(ks[i + 1]!), (t - o0) / (o1 - o0));
  }
}

/** A frame clock the test advances, the timeline the fakes read, and an animator on them. */
export function setup() {
  let now = 0;
  const timeline = { now: 0, animations: [] as FakeAnimation[] };
  const before = Object.getOwnPropertyDescriptor(document, 'timeline');
  // The document timeline stands where the frame clock does, as a browser's does at each frame.
  Object.defineProperty(document, 'timeline', { configurable: true, value: { get currentTime() { return timeline.now; } } });
  const callbacks = new Map<number, (t: number) => void>();
  let next = 1;
  const clock = {
    now: () => now,
    requestFrame: (cb: (t: number) => void): number => { callbacks.set(next, cb); return next++; },
    cancelFrame: (h: number): void => { callbacks.delete(h); },
  };
  onTestFinished(() => {
    if (before) Object.defineProperty(document, 'timeline', before);
    else delete (document as { timeline?: unknown }).timeline;
  });
  const { result, unmount } = renderHook(() => useAnimator(clock));
  /** Runs the frame `ms` from the last; the timeline moves with it. */
  const step = (ms: number): void => act(() => {
    now += ms;
    timeline.now = now;
    for (const a of timeline.animations) a.advance();
    const due = [...callbacks.values()];
    callbacks.clear();
    for (const cb of due) cb(now);
  });
  return { animator: result.current, unmount, step, timeline, pending: () => callbacks.size };
}

/** An element target over `{ x }`, shown as a `translateX`, whose `animate` makes fakes.
 *  `onSet` sees each committed value first, and may throw, or answer another to store in its place. */
export function element(
  timeline: { now: number; animations?: FakeAnimation[] }, x = 0, extra: Frame = {},
  onSet?: (value: { x: number }) => { x: number } | void,
) {
  const el = document.createElement('div');
  const made: FakeAnimation[] = [];
  let styled = 0;
  (el as unknown as { animate: unknown }).animate = (frames: Frame[], o: { duration: number }) => {
    const a = new FakeAnimation(frames, o.duration, timeline);
    made.push(a);
    timeline.animations?.push(a);
    return a;
  };
  let held = { x };
  const target = createElementTarget({
    element: el,
    get: () => held,
    set: (v) => { held = onSet?.(v) ?? v; },
    style: (v) => { styled += 1; return { transform: `translateX(${v.x}px)`, ...extra }; },
  });
  return {
    el,
    target,
    made,
    /** The latest browser animation made for it. */
    last: (): FakeAnimation => made[made.length - 1]!,
    /** How many times its style has been asked for, keyframes and inline writes alike. */
    styled: () => styled,
    inlineX: (): number => Number(/translateX\((-?[\d.e+-]+)px\)/.exec(el.style.transform)?.[1] ?? NaN),
  };
}
