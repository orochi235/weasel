import type { LoupePoint } from './geometry';
import type { LoupeSurface } from './model';
import { centerOf } from './reticle';

/**
 * What a loupe's aim follows. `'follow'` takes every aim it is given, the pointer's; `'pinned'` holds a point of the
 * content still, ignoring aims, until it is pinned elsewhere or set to follow again; `'glass'` aims at the lens's own
 * center, so the lens shows what it sits over, and moves with it.
 *
 * Switching mode leaves the aim where it stands: a pin takes the content under it, Follow follows on from it, and
 * leaving Glass keeps the point the lens's center gave last.
 */
export type LoupeAimMode = 'follow' | 'pinned' | 'glass';

/** Where a loupe is aimed, and what that aim follows. */
export interface LoupeAim {
  readonly mode: LoupeAimMode;
  /** The aim now: the last point followed, where the pin stands on the surface, or under Glass the lens's center. */
  now(): LoupePoint;
  /** Takes `p` as the aim, while following. Whether it took it. */
  follow(p: LoupePoint): boolean;
  /** The content point the pin holds, or `null` while not pinned. */
  readonly pinned: LoupePoint | null;
  /** Pins the content under `p`. */
  pin(p: LoupePoint): void;
  /** Pins content point `c`, one `pinned` gave. */
  hold(c: LoupePoint): void;
  /** Switches to `mode`, the aim standing where it stands now. Whether it changed. */
  setMode(mode: LoupeAimMode): boolean;
}

/** An aim over `surface`, starting at its origin. A pin is held as the content point `surface.worldAt` gives, so it
 *  stays on what it was put on as the surface's camera moves; a surface that cannot say holds its surface point. A
 *  Glass aim on a surface with no lens up stands where it last stood. */
export function createLoupeAim(surface: LoupeSurface, mode: LoupeAimMode): LoupeAim {
  if ((surface.worldAt === undefined) !== (surface.pointFor === undefined)) {
    throw new TypeError(
      '[weasel loupe] A loupe surface implements worldAt and pointFor together or neither: a pin held through one ' +
        'and read back without the other mixes content points with surface points.',
    );
  }
  let current: LoupeAimMode = mode;
  let followed: LoupePoint = { x: 0, y: 0 };
  const copy = (p: LoupePoint): LoupePoint => ({ x: p.x, y: p.y });
  const held = (p: LoupePoint) => copy(surface.worldAt?.(p) ?? p);
  let pinned: LoupePoint | null = mode === 'pinned' ? held(followed) : null;
  const glass = (): LoupePoint => {
    const lens = surface.lens();
    if (lens) followed = centerOf(lens);
    return followed;
  };
  const now = () => {
    if (current === 'glass') return copy(glass());
    return copy(pinned ? (surface.pointFor?.(pinned) ?? pinned) : followed);
  };
  return {
    get mode() { return current; },
    get pinned() { return pinned && copy(pinned); },
    now,
    follow(p) {
      if (current !== 'follow') return false;
      followed = copy(p);
      return true;
    },
    pin(p) { current = 'pinned'; pinned = held(p); },
    hold(c) { current = 'pinned'; pinned = copy(c); },
    setMode(next) {
      if (next === current) return false;
      const at = now();
      current = next;
      pinned = next === 'pinned' ? held(at) : null;
      followed = at;
      return true;
    },
  };
}
