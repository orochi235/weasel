/**
 * The crossfade of the whole view from one level to another. The level on screen stays until every tile
 * of the wanted one that was on screen when it was asked for is held, so no part of the view turns before
 * another; then the two levels' pictures mix over one fade.
 */

/** What a frame shows: the picture at `from`, and over `mix` of it, 0 to 1, the picture at `to`. */
export interface LevelMix {
  readonly from: number;
  readonly to: number;
  readonly mix: number;
  /** When the view turned to each of them: a tile of it that arrived by then turned with it, and has no fade of its
   *  own. `-Infinity` for a level it was not faded to. */
  readonly fromSince: number;
  readonly toSince: number;
}

/** What the fade reads of one frame. */
export interface LevelFadeFrame {
  /** The level the view wants. */
  readonly level: number;
  /** The ids of its tiles on screen. */
  readonly onScreen: readonly string[];
  held(id: string): boolean;
  readonly now: number;
  readonly fadeMs: number;
  /** Whether a picture at level `z` can be drawn for a view at `level`. */
  reaches(z: number): boolean;
}

/** Which level a pyramid shows, and the fade to the next. */
export class LevelFade {
  private shown: number | undefined;
  private shownSince = -Infinity;
  /** `start` is when it would have begun had it run one way since, at `ms` a fade. */
  private fade: { to: number; start: number; since: number; ms: number } | null = null;
  private waiting: { level: number; ids: ReadonlySet<string> } | null = null;

  /** Forget what is on screen: the next frame shows its level at once. */
  reset(): void {
    this.shown = undefined;
    this.shownSince = -Infinity;
    this.fade = null;
    this.waiting = null;
  }

  /** What this frame shows. The fade to a third level waits for the one running; one back to the level it came from
   *  turns it round where it stands. */
  step(f: LevelFadeFrame): LevelMix {
    const { level, now, fadeMs } = f;
    if (!(fadeMs > 0) || this.shown === undefined || !f.reaches(this.shown) || (this.fade !== null && !f.reaches(this.fade.to))) {
      this.reset();
      this.shown = level;
      return { from: level, to: level, mix: 1, fromSince: -Infinity, toSince: -Infinity };
    }
    // A fade time changed mid-fade carries on from the mix it has reached, rather than jumping.
    if (this.fade !== null && this.fade.ms !== fadeMs) {
      const t = this.progress(now);
      this.fade = { ...this.fade, start: now - t * fadeMs, ms: fadeMs };
    }
    if (this.fade !== null) {
      const t = this.progress(now);
      const back = { to: this.shown, start: now - (1 - t) * fadeMs, since: this.shownSince, ms: fadeMs };
      if (t >= 1 || level === this.shown) {
        this.shown = this.fade.to;
        this.shownSince = this.fade.since;
        this.fade = t >= 1 ? null : back;
      }
    }
    if (this.fade === null && level !== this.shown && this.ready(f)) this.fade = { to: level, start: now, since: now, ms: fadeMs };
    if (this.fade !== null || level === this.shown) this.waiting = null;
    const { shown, shownSince: fromSince, fade } = this;
    return fade === null
      ? { from: shown, to: shown, mix: 1, fromSince, toSince: fromSince }
      : { from: shown, to: fade.to, mix: this.progress(now), fromSince, toSince: fade.since };
  }

  private progress(now: number): number {
    return Math.min(1, Math.max(0, (now - this.fade!.start) / this.fade!.ms));
  }

  /** Whether each tile on screen when the level was first wanted is held by now, or off screen. Those a pan uncovers
   *  since are not waited for, or a view that never stops would never turn. */
  private ready(f: LevelFadeFrame): boolean {
    if (this.waiting?.level !== f.level) this.waiting = { level: f.level, ids: new Set(f.onScreen) };
    const { ids } = this.waiting;
    return f.onScreen.every((id) => !ids.has(id) || f.held(id));
  }
}
