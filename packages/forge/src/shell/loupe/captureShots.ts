import { type LensSourceRequest, unavailableText } from '@weasel-js/labkit/loupe';
import type { CapturePayload } from '../../vite/capture/payload';
import type { CaptureClient } from './captureClient';
import type { ForgeComparison } from './conditions';

type Request = LensSourceRequest<ForgeComparison>;

/** Why a capture is not given: the story was edited while it was being taken. */
export const STORY_CHANGED = 'the story changed while it was captured';

/** How many shots are kept for lens sides no attached lens shows, as Difference's are: two per open lens. */
export const LOOSE_SHOTS = 8;

/** What a capture is of: its payload, and that payload's content as a key. */
export interface Target {
  key: string;
  payload: CapturePayload;
}

/** One capture: what it was taken from, and at which revision. */
export interface Shot extends Target {
  lensId: string;
  revision: number;
  bitmap: ImageBitmap;
}

/** A capture on its way, which every ask for the same one waits on. */
interface Flight {
  lensId: string;
  key: string;
  revision: number;
  done: Promise<Shot | { reason: string }>;
}

/** Who asks: the lens attached to the side, whose target decides what the side keeps, or a request that only captures,
 *  as a Pixel grid's or Difference's does, which reads what the side holds without changing what it keeps. */
export type ShotReader = 'lens' | 'capture';

/** One lens side: its lens, its DPR, and whether it shows the comparison or the story as it is. */
export const sideOf = (r: Request): string => `${r.lensId}:${r.dpr}${r.conditions === null ? '' : ':compared'}`;

/** Every Pixels lens side's last image and the captures out for them. It owns every bitmap: one is good until its
 *  side's next capture or until the shot is dropped, and is closed once no side holds it. */
export interface CaptureShots {
  revision(): number;
  /** The capture of `target` the request's side holds, taken since the last story edit. The lens's other side holding
   *  one shares it. Asked by the lens showing the side: `target` is now the side's, and a capture out for another
   *  target no longer replaces what it shows. */
  held(request: Request, target: Target): Shot | null;
  /** Whether a capture of `target` is out for the request's lens. */
  awaiting(request: Request, target: Target): boolean;
  /**
   * The capture of `target` for the request's side: the one held, the one already out for the same lens, or a new one.
   * Asked by the side's lens (the default), its side keeps it unless the lens has aimed elsewhere since or the side was
   * let go of. Asked by a capture-only `reader`, the side keeps it only where it is the lens's target or no lens shows
   * the side, and what the lens waits for is left alone. A shot no side keeps is closed after its callers' turn.
   * Answers why when the endpoint refuses or the story is edited meanwhile, and throws on any other failure.
   */
  take(request: Request, target: Target, reader?: ShotReader): Promise<Shot | { reason: string }>;
  /** Lets go of a side: it keeps nothing, a capture still out for it included, and its lens's target is forgotten. */
  drop(side: string): void;
  /** Drops every shot, the story having been edited. */
  clear(): void;
  /** Drops every shot and forgets who asked for the captures still out: each still answers its callers, and is closed
   *  after their turn. What is asked for next is captured as from the start. */
  dispose(): void;
  /** Whether it holds no shot and has no capture out: nothing a story edit could make stale. */
  idle(): boolean;
}

/** What a caller hears from the shots as they change. */
export interface CaptureShotsHooks {
  /** A side kept a capture that landed, whoever asked for it: a lens showing the side can paint it now. */
  kept?(side: string): void;
  /** A shot or a capture out was added or let go of, so `idle` may answer otherwise. */
  changed?(): void;
}

/** The shots held, by side, and what closes a bitmap once no side holds it. */
function createShelf(revision: () => number, attached: () => ReadonlySet<string>) {
  const shots = new Map<string, Shot>();
  const retiring = new WeakSet<ImageBitmap>();
  const retire = ({ bitmap }: Shot) => {
    if (retiring.has(bitmap)) return;
    retiring.add(bitmap);
    // Promise consumers can still borrow the bitmap through the end of this turn.
    setTimeout(() => {
      for (const held of shots.values()) {
        if (held.bitmap !== bitmap) continue;
        retiring.delete(bitmap);
        return;
      }
      bitmap.close();
    }, 0);
  };
  const evict = (side: string) => {
    const shot = shots.get(side);
    shots.delete(side);
    if (shot) retire(shot);
  };
  // A side no lens shows has no detach to drop it: a stale one goes at the next write, and past `LOOSE_SHOTS` the
  // longest unwritten go.
  const keep = (side: string, shot: Shot) => {
    const replaced = shots.get(side);
    shots.delete(side);
    shots.set(side, shot);
    if (replaced?.bitmap !== shot.bitmap && replaced) retire(replaced);
    const shown = attached();
    const loose = [...shots].filter(([s]) => !shown.has(s));
    let over = loose.length - LOOSE_SHOTS;
    for (const [s, held] of loose) {
      if (s === side) continue;
      if (held.revision !== revision() || over > 0) {
        evict(s);
        over -= 1;
      }
    }
  };
  const clear = () => {
    for (const shot of shots.values()) retire(shot);
    shots.clear();
  };
  return { shots: shots as ReadonlyMap<string, Shot>, retire, evict, keep, clear };
}

/** `attached` names the sides a lens is showing, whose shots are never dropped to make room. */
export function createCaptureShots(
  client: CaptureClient,
  revision: () => number,
  attached: () => ReadonlySet<string>,
  hooks: CaptureShotsHooks = {},
): CaptureShots {
  const shelf = createShelf(revision, attached);
  const { shots, retire, keep } = shelf;
  const out = new Set<Flight>();
  // The capture each side's lens last asked for, while it is out.
  const wants = new Map<string, Flight>();
  // The capture a capture-only request last asked for under each side, while it is out.
  const asks = new Map<string, Flight>();
  // The target key each side's lens last aimed at: while a lens shows the side, only a capture of it is kept there.
  const targets = new Map<string, string>();

  const isOf = (made: Omit<Flight, 'done'>, lensId: string, key: string) =>
    made.lensId === lensId && made.key === key && made.revision === revision();

  /** Hands a finished capture to each side still waiting on it. */
  const land = (flight: Flight, shot: Shot): Shot | { reason: string } => {
    if (revision() !== flight.revision) {
      shot.bitmap.close();
      return { reason: STORY_CHANGED };
    }
    // A side a lens shows keeps only the lens's target; any other keeps what was last asked for under it.
    const shown = attached();
    const askedBy = (by: Map<string, Flight>) => [...by].filter(([, asked]) => asked === flight).map(([side]) => side);
    const asked = new Set([...askedBy(wants), ...askedBy(asks)]);
    const keepers = [...asked].filter((side) => !shown.has(side) || targets.get(side) === flight.key);
    for (const side of keepers) keep(side, shot);
    for (const side of keepers) hooks.kept?.(side);
    const kept = keepers.length > 0;
    // Its callers still read it now, whoever has moved on.
    if (!kept) retire(shot);
    return shot;
  };
  const launch = (lensId: string, { key, payload }: Target): Flight => {
    const at = revision();
    const run = async () => {
      try {
        const got = await client.take(payload);
        if ('refused' in got) return { reason: unavailableText('pixels', got.refused) };
        return land(flight, { lensId, key, payload, revision: at, bitmap: got });
      } finally {
        out.delete(flight);
        for (const by of [wants, asks]) for (const [side, asked] of [...by]) if (asked === flight) by.delete(side);
        hooks.changed?.();
      }
    };
    const flight: Flight = { lensId, key, revision: at, done: run() };
    out.add(flight);
    hooks.changed?.();
    return flight;
  };
  const flying = (lensId: string, key: string) => [...out].find((f) => isOf(f, lensId, key));

  const held = (request: Request, { key }: Target, reader: ShotReader): Shot | null => {
    const side = sideOf(request);
    if (reader === 'lens') targets.set(side, key);
    const own = shots.get(side);
    const found = own && isOf(own, request.lensId, key) ? own : [...shots.values()].find((s) => isOf(s, request.lensId, key));
    if (!found) return null;
    if (reader === 'lens') {
      // Now what the lens shows: a capture still out for it no longer replaces it.
      wants.delete(side);
      if (found !== own) keep(side, found);
    } else if (!attached().has(side)) {
      // Now what was last asked for under a side no lens shows.
      asks.delete(side);
      if (found !== own) keep(side, found);
    }
    return found;
  };

  const clear = () => {
    shelf.clear();
    hooks.changed?.();
  };

  return {
    revision,
    held: (request, target) => held(request, target, 'lens'),
    awaiting: (request, { key }) => flying(request.lensId, key) !== undefined,
    async take(request, target, reader = 'lens') {
      const shot = held(request, target, reader);
      if (shot) return shot;
      const flight = flying(request.lensId, target.key) ?? launch(request.lensId, target);
      (reader === 'lens' ? wants : asks).set(sideOf(request), flight);
      return flight.done;
    },
    drop(side) {
      wants.delete(side);
      targets.delete(side);
      asks.delete(side);
      shelf.evict(side);
      hooks.changed?.();
    },
    clear,
    dispose() {
      for (const by of [out, wants, asks, targets]) by.clear();
      clear();
    },
    idle: () => shots.size === 0 && out.size === 0,
  };
}
