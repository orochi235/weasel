/** Two or more pointers down at once: their geometry, and whether the episode was a tap. */
import { TAP_THRESHOLD_PX } from './thresholds';

/** A position in whatever space the recognizer's `positionOf` reports. */
export interface Point { x: number; y: number }

/** Where two or more pointers sit: what `multiTouchGeometry` reads from their positions. */
export interface MultiTouchGeometry {
  centroid: Point;
  /** Distance between the first two pointers. */
  spread: number;
  /** Direction from the first pointer to the second, in degrees in (-180, 180],
   *  growing clockwise on screen. */
  angle: number;
}

/** Every pointer's centroid, and the first two's spread and angle. All zero with fewer than 2 pointers. */
export function multiTouchGeometry(positions: Iterable<Point>): MultiTouchGeometry {
  const pts = [...positions];
  if (pts.length < 2) return { centroid: { x: 0, y: 0 }, spread: 0, angle: 0 };
  let sumX = 0;
  let sumY = 0;
  for (const p of pts) {
    sumX += p.x;
    sumY += p.y;
  }
  const dx = pts[1]!.x - pts[0]!.x;
  const dy = pts[1]!.y - pts[0]!.y;
  // atan2 gives -180 for a dy of -0 or one too small to move it off -180.
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return {
    centroid: { x: sumX / pts.length, y: sumY / pts.length },
    spread: Math.hypot(dx, dy),
    angle: angle === -180 ? 180 : angle,
  };
}

interface Episode {
  /** The most fingers down at once. */
  fingers: number;
  /** A finger joined already spent on a drag or a long-press, so the episode is no tap. */
  spent: boolean;
  /** Where each finger was when it joined: a pinch about a still center moves
   *  every finger and no centroid. */
  joinedAt: Map<number, Point>;
  moved: boolean;
  startedAt: number;
  /** The long-press time of the finger that set `startedAt`, as read at its press: a hold this long is no tap. */
  maxHoldMs: number;
}

/** A held finger as an episode reads it on joining. */
export interface EpisodeFinger {
  pos: Point;
  pressedAt: number;
  /** The long-press time read at its press. */
  holdMs: number;
  /** Its press is still unspent: no drag opened from it and no long-press took it. */
  fresh: boolean;
}

export interface MultiTouchEpisode {
  /** A finger landed with at least two now down. `hand` is every held finger. */
  join(hand: ReadonlyMap<number, EpisodeFinger>): void;
  moved(pointerId: number, to: Point): void;
  /** A finger lifted at `at`, its last move; a finger landing later under its id is a new one. */
  lifted(pointerId: number, at: Point): void;
  /**
   * The hand dropped below two fingers. The peak finger count when the
   * episode was a tap: brief, under the first finger's long-press time from its press, and no finger moved.
   */
  finish(now: number): number | null;
  /** End the episode with no tap. */
  abandon(): void;
}

/** `tapPx` is the farthest any one finger may travel from where it joined and still tap, read at each measurement. */
export function createMultiTouchEpisode(tapPx: () => number = () => TAP_THRESHOLD_PX): MultiTouchEpisode {
  let episode: Episode | null = null;
  const moved = (pointerId: number, to: Point): void => {
    const from = episode?.joinedAt.get(pointerId);
    if (episode && from && Math.hypot(to.x - from.x, to.y - from.y) > tapPx()) episode.moved = true;
  };
  return {
    join(hand) {
      episode ??= { fingers: 0, spent: false, joinedAt: new Map(), moved: false, startedAt: Infinity, maxHoldMs: 0 };
      episode.fingers = Math.max(episode.fingers, hand.size);
      for (const [id, f] of hand) {
        if (episode.joinedAt.has(id)) continue;
        episode.joinedAt.set(id, { ...f.pos });
        if (f.pressedAt < episode.startedAt) {
          episode.startedAt = f.pressedAt;
          episode.maxHoldMs = f.holdMs;
        }
        if (!f.fresh) episode.spent = true;
      }
    },
    moved,
    lifted(pointerId, at) {
      moved(pointerId, at);
      episode?.joinedAt.delete(pointerId);
    },
    finish(now) {
      const e = episode;
      episode = null;
      if (!e) return null;
      // A hold as long as a long-press is not a tap, for two fingers as for one,
      // timed from the first finger's press.
      const brief = now - e.startedAt < e.maxHoldMs;
      return brief && !e.moved && !e.spent ? e.fingers : null;
    },
    abandon() { episode = null; },
  };
}
