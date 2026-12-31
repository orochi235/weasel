import { clientToCanvas } from '@weasel-js/routing';
import type { LoupeAimInput } from '@weasel-js/loupe';

interface Point { x: number; y: number }

/** What a HUD's contribution tells each loupe on it: where the pointer is, through `loupe.aim` and `loupe.leave`, and
 *  the edges of each press on its canvas, which those never report. */
export interface LensInput extends LoupeAimInput {
  /** Pointer `pointerId` went down on the canvas at this client point; the dispatcher has not routed the press yet. */
  press(clientX: number, clientY: number, pointerId: number, touch: boolean): void;
  /** The dispatcher has routed the last {@link press}. */
  routed(): void;
  /** Pointer `pointerId`, or every one, was released, canceled, or lost, anywhere. */
  release(pointerId?: number): void;
}

/** What the input drives. */
export interface AimedLens {
  aimAt(p: Point): void;
  /** Whether a press at `p` freezes the aim. */
  holds(p: Point): boolean;
  /** The pointer is at `p`. `keep`: a finger dragged here, which hides nothing it has shown. */
  pointerAt?(p: Point, keep: boolean): void;
  leave?(): void;
}

/**
 * The input of a HUD lens, each point relative to `input`, in its CSS px. A press that begins where `holds` answers
 * true freezes the aim until that pointer lets go: the lens camera follows the aim, so re-aiming mid-drag would move
 * the world under the pointer. A pointer pressed while another holds the lens changes nothing.
 */
export function lensAimInput(input: HTMLElement, lens: AimedLens): LensInput {
  let press: { pointerId: number; touch: boolean; holds: boolean } | null = null;
  /** Where a press landed that the dispatcher has yet to route. */
  let landed: Point | null = null;
  /** The pointer last seen was a finger, which leaves the canvas each time it lifts. */
  let touched = false;
  const local = (clientX: number, clientY: number): Point | null => {
    const at = clientToCanvas(input, clientX, clientY);
    return at && { x: at[0], y: at[1] };
  };
  return {
    press(clientX, clientY, pointerId, touch) {
      if (press && press.pointerId !== pointerId) return;
      const p = local(clientX, clientY);
      press = { pointerId, touch, holds: p !== null && lens.holds(p) };
      landed = p;
      touched = touch;
    },
    routed() {
      const p = landed;
      landed = null;
      if (p) lens.pointerAt?.(p, false);
    },
    release(pointerId) {
      if (pointerId === undefined || press?.pointerId === pointerId) press = null;
    },
    aimAt(clientX, clientY, held) {
      const p = local(clientX, clientY);
      // Nowhere on `input`, as while a transform flattens it: the aim stays where it was.
      if (!p) return;
      if (!held) {
        touched = false;
        // A mouse moving unpressed has let go, wherever its release went; a finger's press outlasts a mouse's hover.
        if (press?.touch === false) press = null;
      }
      landed = null;
      lens.pointerAt?.(p, held && touched);
      if (!press?.holds) lens.aimAt(p);
    },
    leave() {
      if (touched) return;
      landed = null;
      lens.leave?.();
    },
  };
}
