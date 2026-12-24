/** Saying where the anchors of a path rebuilt from another lay on it: what a resample and a refit answer. */
import type { PolygonPath } from '../path';
import type { AnchorSet } from './anchorEdits';
import { heldBy, pointOn, writeTrackedAnchors, type PointOrigin } from './anchorOrigins';
import type { Held } from './anchorSources';

/** Places the anchors of one rebuilt subpath, called once for each in the order they are written. */
export interface SubpathPlacer {
  /** The next anchor is the source subpath's anchor `index`, kept. */
  keep(index: number): void;
  /** The next anchor is a new one, `t` of the way from source anchor `from` to `to`. */
  between(from: number, to: number, t: number): void;
}

/** Collects the places of every anchor written for a path rebuilt from `path`, `set` its own anchors. */
export class AnchorPlacing {
  private readonly held: (Held | undefined)[] = [];
  private readonly origins: (PointOrigin | null)[] = [];
  private readonly sources: Held[][];

  constructor(private readonly path: PolygonPath, set: AnchorSet) {
    this.sources = heldBy(path, set);
  }

  /** The placer for anchors from source subpath `s`. */
  subpath(s: number): SubpathPlacer {
    const { held, origins } = this;
    const source = this.sources[s]!;
    const point = (index: number, side: 'leaving' | 'arriving') => {
      const entry = source[index]!;
      const p = pointOn(entry, side);
      return p >= 0 ? p : entry.pen ?? -1;
    };
    // Only a start before the first command has neither a stored point nor a pen's.
    const fallback = source.find((entry) => entry.point >= 0)?.point ?? source[0]?.closing ?? -1;
    return {
      keep(index) {
        const entry = source[index]!;
        held.push(entry);
        const a = entry.point >= 0 ? entry.point : entry.pen ?? fallback;
        origins.push(a < 0 ? null : { a, b: a, t: 0, ...(entry.point < 0 ? { made: true } : {}) });
      },
      between(from, to, t) {
        const left = point(from, 'leaving');
        const right = point(to, 'arriving');
        const a = left >= 0 ? left : right >= 0 ? right : fallback;
        const b = right >= 0 ? right : a;
        held.push(undefined);
        origins.push(a < 0 ? null : { a, b, t, made: true });
      },
    };
  }

  /** `set`, the rebuilt anchors placed, as a path, with where each of its points came from. */
  write(set: AnchorSet): { path: PolygonPath; origins: (PointOrigin | null)[] } {
    return writeTrackedAnchors(this.path, set, this.held, this.origins);
  }
}
