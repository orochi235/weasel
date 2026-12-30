/**
 * One frame in flight at a time: what the page sends when its host asks for a frame, what it
 * holds back while one is out, and what it does when one lands or is lost.
 *
 * Animator calls are the one thing a lost frame cannot rebuild from the page's state, so each is numbered as it is
 * first sent and goes again with every frame until a `drawn` says the worker took it in; the worker skips a number it
 * already took, so a call whose frame landed and whose answer was lost still runs once.
 */
import type { FrameWriter, FrameMessage } from './frameWriter';
import type { AnimationOp, FrameTime, ToWorker, WireAnimation, WorkerFrameTiming } from './protocol';
import type { Requests } from './requests';
import { foldAnimationOp } from './foldAnimationOp';
import { cloneablePart } from './cloneable';

export type FrameAck = { timing?: WorkerFrameTiming } | null;

export interface FrameSync {
  /** Send the next frame, at `at`, or mark one owed while one is in flight. */
  sync(write: () => FrameMessage, at: FrameTime, onTiming?: (timing: WorkerFrameTiming) => void): void;
  /** An animator call made at `at`, to send with the next frame, folded into those not yet sent
   *  (`foldAnimationOp`): a stopped frame loop holds one call per run played and not canceled, one per distinct
   *  cancel, and between each two of those one call per state. A call already sent is never folded into. */
  queue(op: AnimationOp, at: FrameTime): void;
  /** The page's frames came back at `at` after time nobody saw: the calls not yet sent count as made then. */
  resume(at: FrameTime): void;
  /** The worker took in every animator call numbered up to `n`. */
  taken(n: number): void;
}

export function createFrameSync(hooks: {
  frames: FrameWriter;
  acks: Requests<FrameAck>;
  post: (msg: ToWorker) => void;
  due: () => void;
  warn: (what: string, detail: unknown) => void;
  stopped: () => boolean;
}): FrameSync {
  const { frames, acks, post, due, warn, stopped } = hooks;
  /** Calls not yet sent, which a later call may fold. */
  const unsent: { op: AnimationOp; at: FrameTime }[] = [];
  let resumedAt: FrameTime | null = null;
  /** Calls sent and not yet taken in, oldest first. */
  const sent: WireAnimation[] = [];
  let numbered = 0;
  let inFlight = false;
  let owed = false;

  /** The frame landed, or will not be answered: either way the next can go, and a lost one may
   *  not have arrived, so the next carries everything. */
  const landed = (ack: FrameAck) => {
    inFlight = false;
    if (stopped()) return;
    if (!ack) frames.lost();
    if (owed || !ack) { owed = false; due(); }
  };
  const send = (msg: FrameMessage, onTiming?: (timing: WorkerFrameTiming) => void) => {
    const ask = (frame: FrameMessage) => {
      acks.ask((id) => post({ ...frame, id }), (ack) => {
        try {
          if (ack?.timing) onTiming?.(ack.timing);
        } finally {
          landed(ack);
        }
      });
    };
    try {
      try {
        ask(msg);
      } catch (e) {
        // By name: the DOMException class differs between realms.
        if ((e as { name?: unknown } | null)?.name !== 'DataCloneError') throw e;
        // The page's own values (a function in a node's data, say) stay on the page; the rest
        // of the frame goes.
        const dropped: string[] = [];
        const kept = cloneablePart(msg, dropped) as FrameMessage;
        for (const path of dropped) warn('a frame value the render worker cannot receive was left out:', path);
        ask(kept);
      }
    } catch (e) {
      // Nothing of the frame arrived, so the next carries everything, the animator calls among it.
      frames.lost();
      warn('a frame could not be sent:', e);
      due();
      return;
    }
    inFlight = true;
  };

  return {
    sync(write, at, onTiming) {
      if (inFlight) { owed = true; return; }
      const msg = write();
      msg.at = at;
      if (resumedAt) sent.push({ n: ++numbered, at: resumedAt, resumed: true });
      resumedAt = null;
      for (const { op, at: made } of unsent) sent.push({ n: ++numbered, at: made, op });
      unsent.length = 0;
      if (sent.length > 0) msg.animations = sent.slice();
      send(msg, onTiming);
    },
    queue: (op, at) => { foldAnimationOp(unsent, { op, at }); },
    resume: (at) => {
      resumedAt = at;
      for (const q of unsent) q.at = at;
    },
    taken: (n) => {
      let drop = 0;
      while (drop < sent.length && sent[drop]!.n <= n) drop++;
      sent.splice(0, drop);
    },
  };
}
