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

/** One lens side: its lens, its DPR, and whether it shows the comparison or the story as it is. */
export const sideOf = (r: Request): string => `${r.lensId}:${r.dpr}${r.conditions === null ? '' : ':compared'}`;

/** Every Pixels lens side's last image and the captures out for them. It owns every bitmap: one is good until its
 *  side's next capture or until the shot is dropped, and is closed once no side holds it. */
export interface CaptureShots {
  revision(): number;
  /** The capture of `target` the request's side holds, taken since the last story edit. The lens's other side holding
   *  one shares it. */
  held(request: Request, target: Target): Shot | null;
  /** Whether a capture of `target` is out for the request's lens. */
  awaiting(request: Request, target: Target): boolean;
  /**
   * The capture of `target` for the request's side: the one held, the one already out for the same lens, or a new one.
   * Its side keeps it, unless the side has asked for another since or was let go of; then it is closed after its
   * callers' turn. Answers why when the endpoint refuses or the story is edited meanwhile, and throws on any other failure.
   */
  take(request: Request, target: Target): Promise<Shot | { reason: string }>;
  /** Lets go of a side: it keeps nothing, a capture still out for it included. */
  drop(side: string): void;
  /** Drops every shot, the story having been edited. */
  clear(): void;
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

/** `attached` names the sides a lens is showing, whose shots are never dropped to make room. */
export function createCaptureShots(
  client: CaptureClient,
  revision: () => number,
  attached: () => ReadonlySet<string>,
  hooks: CaptureShotsHooks = {},
): CaptureShots {
  const shots = new Map<string, Shot>();
  const out = new Set<Flight>();
  // The capture each side last asked for, while it is out: the only one the side will keep.
  const wants = new Map<string, Flight>();

  const letGo = (shot: Shot | undefined) => {
    if (!shot) return;
    for (const held of shots.values()) if (held.bitmap === shot.bitmap) return;
    shot.bitmap.close();
  };
  const evict = (side: string) => {
    const shot = shots.get(side);
    shots.delete(side);
    letGo(shot);
  };
  // A side no lens shows has no detach to drop it: a stale one goes at the next write, and past `LOOSE_SHOTS` the
  // longest unwritten go.
  const keep = (side: string, shot: Shot) => {
    const replaced = shots.get(side);
    shots.delete(side);
    shots.set(side, shot);
    letGo(replaced);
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
  const isOf = (made: Omit<Flight, 'done'>, lensId: string, key: string) =>
    made.lensId === lensId && made.key === key && made.revision === revision();

  /** Hands a finished capture to each side still waiting on it. */
  const land = (flight: Flight, shot: Shot): Shot | { reason: string } => {
    if (revision() !== flight.revision) {
      shot.bitmap.close();
      return { reason: STORY_CHANGED };
    }
    const keepers = [...wants].filter(([, wanted]) => wanted === flight).map(([side]) => side);
    for (const side of keepers) keep(side, shot);
    for (const side of keepers) hooks.kept?.(side);
    const kept = keepers.length > 0;
    // Its callers still read it now, whoever has moved on.
    if (!kept) setTimeout(() => letGo(shot), 0);
    return shot;
  };
  const launch = (lensId: string, { key, payload }: Target): Flight => {
    const at = revision();
    const run = async () => {
      try {
        const bitmap = await client.take(payload);
        if (bitmap !== null) return land(flight, { lensId, key, payload, revision: at, bitmap });
        const status = client.status();
        return { reason: unavailableText('pixels', status === true ? 'the capture was refused' : status) };
      } finally {
        out.delete(flight);
        for (const [side, wanted] of [...wants]) if (wanted === flight) wants.delete(side);
        hooks.changed?.();
      }
    };
    const flight: Flight = { lensId, key, revision: at, done: run() };
    out.add(flight);
    hooks.changed?.();
    return flight;
  };
  const flying = (lensId: string, key: string) => [...out].find((f) => isOf(f, lensId, key));

  const held = (request: Request, { key }: Target): Shot | null => {
    const side = sideOf(request);
    const own = shots.get(side);
    const found = own && isOf(own, request.lensId, key) ? own : [...shots.values()].find((s) => isOf(s, request.lensId, key));
    if (!found) return null;
    // Now what the side asked for last: a capture still out for it no longer replaces it.
    wants.delete(side);
    if (found !== own) keep(side, found);
    return found;
  };

  return {
    revision,
    held,
    awaiting: (request, { key }) => flying(request.lensId, key) !== undefined,
    async take(request, target) {
      const shot = held(request, target);
      if (shot) return shot;
      const flight = flying(request.lensId, target.key) ?? launch(request.lensId, target);
      wants.set(sideOf(request), flight);
      return flight.done;
    },
    drop(side) {
      wants.delete(side);
      evict(side);
      hooks.changed?.();
    },
    clear() {
      const bitmaps = new Set([...shots.values()].map((s) => s.bitmap));
      shots.clear();
      for (const bitmap of bitmaps) bitmap.close();
      hooks.changed?.();
    },
    idle: () => shots.size === 0 && out.size === 0,
  };
}
