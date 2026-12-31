/**
 * The page's hold on a render worker's animator. Each call is queued and goes with the next
 * frame, after the scene changes that frame carries, so a program plays on the scene the page
 * showed when it asked. While no frame goes (the canvas hidden), a pause, resume or scale call
 * replaces an earlier one it settles when no program or cancel callback could have read the earlier
 * one in between, and a run canceled before it was sent never starts; every other call waits, and
 * they apply in order with the next frame.
 */
import type { AnimationOp } from '../wire/protocol';

/** One animation a worker program started, steered from the page. */
export interface WorkerAnimationHandle {
  readonly id: number;
  /** Stop the run this handle steers. Called before its `play` was sent, it drops the play, so
   *  the program never runs: nothing it would have started, the runs it returned no handle for
   *  included, begins. */
  cancel(): void;
  pause(): void;
  resume(): void;
  setTimeScale(scale: number): void;
}

/** The worker's animator as the page reaches it. The programs are the worker module's, registered
 *  with `serveSceneRender({ animations })`; keys are the ones those programs give what they start. */
export interface WorkerAnimator {
  /** Run the program registered as `program`, handing it `params`, which cross as data. */
  play(program: string, params?: unknown): WorkerAnimationHandle;
  cancelKey(key: string): void;
  pauseKey(key: string): void;
  resumeKey(key: string): void;
  /** Stop every run. A `play` still waiting for a frame is dropped, so its program never runs. */
  cancelAll(): void;
  pause(): void;
  resume(): void;
  setTimeScale(scale: number): void;
}

/** A {@link WorkerAnimator} whose calls go to `queue`. */
export function workerAnimator(queue: (op: AnimationOp) => void): WorkerAnimator {
  let next = 0;
  return {
    play(key, params) {
      // Checked here: queued, it would fail every frame it rode on, and the worker would stop painting.
      // The copy is what goes, so a caller editing its object before the frame changes nothing queued.
      let sent: unknown;
      if (params !== undefined) {
        try {
          sent = structuredClone(params);
        } catch (e) {
          throw new TypeError(`[weasel] animator.play('${key}'): params must be data a worker can receive (${String(e)})`);
        }
      }
      const id = ++next;
      queue({ op: 'play', id, key, ...(params !== undefined ? { params: sent } : {}) });
      return {
        id,
        cancel: () => queue({ op: 'cancel', id }),
        pause: () => queue({ op: 'pause', id }),
        resume: () => queue({ op: 'resume', id }),
        setTimeScale: (scale) => queue({ op: 'scale', id, scale }),
      };
    },
    cancelKey: (key) => queue({ op: 'cancelKey', key }),
    pauseKey: (key) => queue({ op: 'pauseKey', key }),
    resumeKey: (key) => queue({ op: 'resumeKey', key }),
    cancelAll: () => queue({ op: 'cancelAll' }),
    pause: () => queue({ op: 'pauseAll' }),
    resume: () => queue({ op: 'resumeAll' }),
    setTimeScale: (scale) => queue({ op: 'scaleAll', scale }),
  };
}
