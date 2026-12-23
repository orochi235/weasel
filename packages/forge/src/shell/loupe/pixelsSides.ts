import type { CapturePayload } from '../../vite/capture/payload';
import type { PixelsLens } from './pixelsLens';

/** Why a capture is not given: the story was edited while it was being taken. */
export const STORY_CHANGED = 'the story changed while it was captured';

/** How many shots a source keeps for lens sides no attached lens shows, as Difference's are: two per open lens. */
export const LOOSE_SHOTS = 8;

/** One lens side's last image: what it was captured from, and at which story revision. */
export interface Shot {
  key: string;
  revision: number;
  bitmap: ImageBitmap;
  payload: CapturePayload;
}

/** What a capture is asked for by: the payload, and its content as a key. */
export type Wanted = Pick<Shot, 'key' | 'payload'>;

/** A capture on its way, taken at a story `revision`. */
interface Flight {
  key: string;
  revision: number;
  result: Promise<Shot | { reason: string }>;
}

/** What a source knows of one lens side; one holding neither is removed. */
interface Side {
  shot: Shot | null;
  /** The side's newest request, until it finishes. */
  flight: Flight | null;
}

export interface PixelsSidesOptions {
  take(payload: CapturePayload): Promise<ImageBitmap | null>;
  /** Why `take` answered with no image. */
  refusal(): string;
  revision(): number;
  subscribeRevision(fn: () => void): () => void;
}

/**
 * Each lens side's last image and the capture on its way, whoever asked for it, by `sideOf`.
 *
 * The sides own every bitmap: one handed out is good until its side's next, or until the shot is dropped, and is
 * closed then. An edit to any story drops every shot.
 */
export interface PixelsSides {
  /** The side's image, if it is a capture of `key` taken since the last story edit. */
  held(side: string, key: string): Shot | null;
  /**
   * Captures `wanted` for `side`, or joins the capture of it already on its way. The side keeps the image, and its
   * attached lenses are told, unless a newer request was made for the side or it was let go of meanwhile: then the
   * image is good only for the caller's own turn. Rejects when the capture fails.
   */
  take(side: string, wanted: Wanted): Promise<Shot | { reason: string }>;
  attach(lens: PixelsLens): void;
  /** Lets go of the lens's side too, once no other attached lens shows it. */
  detach(lens: PixelsLens): void;
  lenses(): readonly PixelsLens[];
}

export function createPixelsSides(opts: PixelsSidesOptions): PixelsSides {
  const sides = new Map<string, Side>();
  const lenses = new Set<PixelsLens>();
  let unrevise: (() => void) | null = null;
  const lensesOf = (side: string) => [...lenses].filter((l) => l.side() === side);

  /** Hears of story edits only while there is something an edit makes stale. */
  const follow = () => {
    if (sides.size > 0 || lenses.size > 0) {
      unrevise ??= opts.subscribeRevision(revised);
      return;
    }
    unrevise?.();
    unrevise = null;
  };
  const set = (side: string, next: Side) => {
    const was = sides.get(side);
    // Set last, so that the map's order is how long each side has gone unwritten.
    sides.delete(side);
    if (next.shot || next.flight) sides.set(side, next);
    if (was?.shot && was.shot !== next.shot) was.shot.bitmap.close();
  };
  const revised = () => {
    const now = opts.revision();
    for (const [side, { shot, flight }] of [...sides]) {
      set(side, { shot: shot?.revision === now ? shot : null, flight: flight?.revision === now ? flight : null });
    }
    for (const lens of [...lenses]) lens.revised();
    follow();
  };
  /** No detach drops a side only a capture writes, so past `LOOSE_SHOTS` the longest unwritten lose their shots. */
  const evict = () => {
    const loose = [...sides].filter(([side, { shot }]) => shot && lensesOf(side).length === 0);
    for (const [side, { flight }] of loose.slice(0, Math.max(0, loose.length - LOOSE_SHOTS))) set(side, { shot: null, flight });
  };

  const request = (side: string, { key, payload }: Wanted): Flight => {
    const revision = opts.revision();
    const newest = () => sides.get(side)?.flight === flight;
    const finish = async (): Promise<Shot | { reason: string }> => {
      try {
        const bitmap = await opts.take(payload);
        if (bitmap === null) return { reason: opts.refusal() };
        if (opts.revision() !== revision) {
          bitmap.close();
          return { reason: STORY_CHANGED };
        }
        const shot = { key, revision, bitmap, payload };
        if (!newest()) {
          setTimeout(() => bitmap.close(), 0);
          return shot;
        }
        set(side, { shot, flight: null });
        evict();
        for (const lens of lensesOf(side)) lens.measure();
        return shot;
      } finally {
        if (newest()) set(side, { shot: sides.get(side)?.shot ?? null, flight: null });
        follow();
      }
    };
    const flight: Flight = { key, revision, result: finish() };
    return flight;
  };

  return {
    held(side, key) {
      const shot = sides.get(side)?.shot;
      return shot?.key === key && shot.revision === opts.revision() ? shot : null;
    },
    take(side, wanted) {
      const { shot = null, flight = null } = sides.get(side) ?? {};
      if (flight?.key === wanted.key && flight.revision === opts.revision()) return flight.result;
      const next = request(side, wanted);
      set(side, { shot, flight: next });
      follow();
      return next.result;
    },
    attach(lens) {
      lenses.add(lens);
      follow();
    },
    detach(lens) {
      lenses.delete(lens);
      const side = lens.side();
      if (lensesOf(side).length === 0) set(side, { shot: null, flight: null });
      follow();
    },
    lenses: () => [...lenses],
  };
}
