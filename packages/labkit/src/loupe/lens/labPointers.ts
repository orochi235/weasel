import { createHolds, createKeyedEmitter } from '@weasel-js/registry';
import { trackFramePointers } from './framePointers';
import type { LoupePoint } from './lensTypes';

const moves = createKeyedEmitter<HTMLElement, [point: LoupePoint, insideFrame: boolean]>();

const tracked = createHolds<HTMLElement>((body) => {
  const move = (e: PointerEvent) => moves.emit(body, { x: e.clientX, y: e.clientY }, false);
  body.addEventListener('pointermove', move, { capture: true, passive: true });
  const offFrames = trackFramePointers(body, (point) => moves.emit(body, point, true));
  return () => {
    offFrames();
    body.removeEventListener('pointermove', move, { capture: true });
  };
});

/** Shares the lab's pointer tracking between consumers, with frame points mapped to the lab document. */
export function watchLabPointers(
  body: HTMLElement,
  listener: (point: LoupePoint, insideFrame: boolean) => void,
): () => void {
  const unsubscribe = moves.subscribe(body, listener);
  const release = tracked.hold(body);
  return () => {
    unsubscribe();
    release();
  };
}
