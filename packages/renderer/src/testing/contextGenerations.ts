import { getOwn } from '@weasel-js/registry';

import { GL_CONSTANTS } from './glConstants';

/**
 * The context's generations: a loss ends one and the restore another, since what a lost context hands out is as
 * dead as what it held. Each handle the recorder mints is of the generation it was minted in, and one of an earlier
 * generation is dead, as is one killed since. Each of `states` is dropped as a generation ends. Listening from the
 * recorder's creation, it hears an event before any renderer does, so its answers are current when a renderer's
 * handler asks.
 */
export function watchGenerations(canvas: EventTarget, states: readonly { lose(): void }[]) {
  let current = 0;
  let lost = false;
  let lossReported = false;
  const born = new WeakMap<object, number>();
  const killed = new WeakSet<object>();
  for (const [event, nowLost] of [['webglcontextlost', true], ['webglcontextrestored', false]] as const) {
    canvas.addEventListener(event, () => {
      lost = nowLost;
      lossReported = false;
      current++;
      for (const state of states) state.lose();
    });
  }
  /** Whether `value` is a handle that was killed, or that the recorder minted in an earlier generation. One it never
   *  minted, as a test may pass, is alive until killed. */
  const isDead = (value: unknown): boolean => {
    if (typeof value !== 'object' || value === null) return false;
    if (killed.has(value)) return true;
    const generation = born.get(value);
    return generation !== undefined && generation !== current;
  };
  return {
    /** A handle made while the context is lost is dead from birth: no call takes it then, and the restore ends its
     *  generation. WebGL hands out an invalidated object there, not null (WebGL 1.0, "The Context Lost Event"). */
    mint(handle: object) { born.set(handle, current); },
    /** `handle` was deleted, and no later call may use it. */
    kill(handle: unknown) { if (typeof handle === 'object' && handle !== null) killed.add(handle); },
    /** Whether a call given `args` does nothing: the context is lost, or one of them is a dead handle. */
    isInert: (args: readonly unknown[]): boolean => lost || args.some(isDead),
    /** What the inert call `name` answers, as WebGL answers it. */
    inertAnswer(name: string): unknown {
      if (lost && name === 'getError') {
        const error = lossReported ? GL_CONSTANTS.NO_ERROR : GL_CONSTANTS.CONTEXT_LOST_WEBGL;
        lossReported = true;
        return error;
      }
      if (Object.hasOwn(INERT_ANSWERS, name)) return getOwn(INERT_ANSWERS, name);
      if (/^is[A-Z]/.test(name)) return false;
      return /^get[A-Z]/.test(name) ? null : undefined;
    },
  };
}

/** The inert calls that answer neither false for an `is…` nor null for a `get…`. `isContextLost` takes no handle, so
 *  it is inert only while the context is lost. */
const INERT_ANSWERS: Readonly<Record<string, unknown>> = {
  isContextLost: true,
  getAttribLocation: -1,
  getFragDataLocation: -1,
  getVertexAttribOffset: 0,
  checkFramebufferStatus: GL_CONSTANTS.FRAMEBUFFER_UNSUPPORTED,
};
