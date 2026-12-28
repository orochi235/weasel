import { trackFramePointers } from './framePointers';
import type { LoupePoint } from './lensTypes';

type Listener = (point: LoupePoint, insideFrame: boolean) => void;

interface PointerStream {
  listeners: Set<Listener>;
  stop: () => void;
}

const streams = new WeakMap<HTMLElement, PointerStream>();

function start(body: HTMLElement): PointerStream {
  const listeners = new Set<Listener>();
  const report = (point: LoupePoint, insideFrame: boolean) => {
    for (const listener of listeners) listener(point, insideFrame);
  };
  const move = (e: PointerEvent) => report({ x: e.clientX, y: e.clientY }, false);
  body.addEventListener('pointermove', move, { capture: true, passive: true });
  const offFrames = trackFramePointers(body, (point) => report(point, true));
  return {
    listeners,
    stop() {
      offFrames();
      body.removeEventListener('pointermove', move, { capture: true });
    },
  };
}

/** Shares the lab's pointer tracking between consumers, with frame points mapped to the lab document. */
export function watchLabPointers(body: HTMLElement, listener: Listener): () => void {
  const stream = streams.get(body) ?? start(body);
  streams.set(body, stream);
  stream.listeners.add(listener);
  return () => {
    stream.listeners.delete(listener);
    if (stream.listeners.size > 0) return;
    stream.stop();
    streams.delete(body);
  };
}
