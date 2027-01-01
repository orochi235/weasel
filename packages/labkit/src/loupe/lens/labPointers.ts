import { createHolds, createKeyedEmitter, createPart } from '@weasel-js/registry';
import { trackFramePointers } from './framePointers';
import type { LoupePoint } from './lensTypes';

const moves = createKeyedEmitter<HTMLElement, [point: LoupePoint, insideFrame: boolean]>();

type Schedule = (run: () => void) => void;

const schedulesOf = createPart((_body: HTMLElement) => new Set<Schedule>());

const tracked = createHolds<HTMLElement>((body) => {
  const move = (e: PointerEvent) => moves.emit(body, { x: e.clientX, y: e.clientY }, false);
  body.addEventListener('pointermove', move, { capture: true, passive: true });
  const schedules = schedulesOf(body);
  const offFrames = trackFramePointers(
    body,
    (point) => moves.emit(body, point, true),
    (run) => {
      let done = false;
      const once = () => {
        if (done) return;
        done = true;
        run();
      };
      for (const schedule of schedules) schedule(once);
    },
  );
  return () => {
    offFrames();
    body.removeEventListener('pointermove', move, { capture: true });
  };
});

/** Shares the lab's pointer tracking between consumers, with frame points mapped to the lab document. */
export function watchLabPointers(
  body: HTMLElement,
  listener: (point: LoupePoint, insideFrame: boolean) => void,
  schedule: Schedule,
): () => void {
  const unsubscribe = moves.subscribe(body, listener);
  const schedules = schedulesOf(body);
  const ownSchedule: Schedule = (run) => schedule(run);
  schedules.add(ownSchedule);
  const release = tracked.hold(body);
  return () => {
    schedules.delete(ownSchedule);
    unsubscribe();
    release();
  };
}
