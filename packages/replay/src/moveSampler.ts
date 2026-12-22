export const moveEndsPress = (pressButtons: number | undefined, moveButtons: number | undefined): boolean =>
  (pressButtons ?? 0) !== 0 && moveButtons === 0;

import type { RecordedEvent, RecordingProfile } from './recording';

/** Which pointer moves a recording keeps, by profile, held presses and the throttle. */
export class MoveSampler {
  /** Pointers with an active pointerdown that hasn't seen its matching up/cancel yet, each with
   *  the `buttons` of its press and of its latest kept move. */
  readonly held = new Map<number, { press: number; last: number }>();
  /** `t` of each pointer's most recently kept move. A pointer with none, as after its press,
   *  has its next move let through unconditionally. */
  private readonly lastMoveT = new Map<number, number>();

  constructor(private profile: RecordingProfile = 'gesture-only', private throttleMs = 16) {}

  reset(profile: RecordingProfile, throttleMs: number): void {
    this.profile = profile;
    this.throttleMs = throttleMs;
    this.clear();
  }

  /** Forget every pointer, held or throttled. */
  clear(): void {
    this.held.clear();
    this.lastMoveT.clear();
  }

  /** Whether a move of `pointerId` at `t` is kept; a kept move restarts that pointer's throttle. */
  keeps(pointerId: number, t: number): boolean {
    if (this.profile === 'events-only') return false;
    if (this.profile === 'gesture-only' && !this.held.has(pointerId)) return false;
    if (this.throttleMs > 0 && t - (this.lastMoveT.get(pointerId) ?? -Infinity) < this.throttleMs) return false;
    this.lastMoveT.set(pointerId, t);
    return true;
  }

  /** Whether a held pointer's move at `t` pressed or released a button, which is kept in every
   *  profile and past the throttle, like a press; it restarts that pointer's throttle. */
  changesButtons(pointerId: number, t: number, buttons: number): boolean {
    const hold = this.held.get(pointerId);
    if (!hold || hold.last === buttons) return false;
    hold.last = buttons;
    this.lastMoveT.set(pointerId, t);
    return true;
  }

  /** Whether a held pointer's `buttons` differ from its press's. */
  differsFromPress(pointerId: number, buttons: number): boolean {
    return (this.held.get(pointerId)?.press ?? 0) !== buttons;
  }

  /** Track a press or release. The first move of every new gesture is let through, since
   *  threshold-crossing info is the most replay-relevant move. */
  track(type: RecordedEvent['type'], pointerId: number, buttons: number): void {
    if (type === 'pointerdown') {
      this.held.set(pointerId, { press: buttons, last: buttons });
      this.lastMoveT.delete(pointerId);
    }
    if (type === 'pointerup' || type === 'pointercancel' || (type === 'pointermove' && moveEndsPress(this.held.get(pointerId)?.press, buttons))) {
      this.held.delete(pointerId);
      this.lastMoveT.delete(pointerId);
    }
  }

  leave(pointerId: number): void {
    this.lastMoveT.delete(pointerId);
  }

  /** The latest pointer still held. */
  latest(): number | undefined {
    return [...this.held.keys()].at(-1);
  }
}
