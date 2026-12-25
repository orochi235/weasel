import {
  canvasToClient,
  clientToCanvas,
  effectivePose,
  type LayoutBox,
  layoutBoxOf,
  type Op,
  type PoseHold,
  type RectPose,
  sceneToAdapter,
  type View,
  viewScreenToWorld,
  viewWorldToScreen,
} from '@weasel-js/core';
import { clamp } from '@weasel-js/geom';
import { type RefObject, useCallback, useRef } from 'react';
import {
  type LensSampler,
  type LensSources,
  readoutStatus,
  sourceStatus,
} from '../sources/lensSource';
import type { LensAttachment } from './LensOverlay';
import { closeLens, type LensActionApi, MAX_LENSES, openGlass } from './lensActionDefs';
import { addLensOps, aimAt, lensesOf, lensIdsOf, settingsOf } from './lensScene';
import {
  BODY_SIZE,
  type LensReadout,
  type LensScene,
  type LensSourceKind,
  type LoupePoint,
} from './lensTypes';

const samePose = (a: RectPose, b: RectPose): boolean =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/** Each new lens's body sits this far further along than the last, so lenses added in a row do not stack. */
const STAGGER = 24;

/** A client point in the scene's px: in `frame`'s px, then back through the camera the scene is drawn by. Null while a
 *  transform flattens `frame`. */
function clientToScene(
  frame: HTMLElement,
  view: View | undefined,
  client: LoupePoint,
): LoupePoint | null {
  const at = clientToCanvas(frame, client.x, client.y);
  if (!at) return null;
  const p = { x: at[0], y: at[1] };
  return view ? viewScreenToWorld(view, p) : p;
}

/** A scene point in client px: through the camera to `frame`'s px, then out to the client. */
export function sceneToClient(
  frame: HTMLElement,
  view: View | undefined,
  p: LoupePoint,
): LoupePoint {
  const at = view ? viewWorldToScreen(view, p) : p;
  const [x, y] = canvasToClient(frame, at.x, at.y);
  return { x, y };
}

/** Where the lab body lies in the scene's px: the region a new lens is kept inside. */
interface Region {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function regionOf(body: HTMLElement, frame: HTMLElement, view: View | undefined): Region | null {
  const box: LayoutBox = layoutBoxOf(body);
  const a = clientToScene(frame, view, { x: box.left, y: box.top });
  const b = clientToScene(frame, view, {
    x: box.left + box.width * box.scale.x,
    y: box.top + box.height * box.scale.y,
  });
  if (!a || !b) return null;
  return {
    left: Math.min(a.x, b.x),
    top: Math.min(a.y, b.y),
    right: Math.max(a.x, b.x),
    bottom: Math.max(a.y, b.y),
  };
}

/** `v` kept in `[lo, hi]`, or the middle of the two when the span is too short to hold it. */
const within = (v: number, lo: number, hi: number): number =>
  lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi);

/** A new body beside its reticle, in the frame's px, flipped left where the right has no room. */
function bodyBeside(reticle: LoupePoint, region: Region, n: number): LoupePoint {
  const half = BODY_SIZE / 2;
  const gap = BODY_SIZE * 0.75 + STAGGER * n;
  const x = reticle.x + gap + half > region.right ? reticle.x - gap : reticle.x + gap;
  return {
    x: within(x, region.left + half, region.right - half),
    y: within(reticle.y + STAGGER * n, region.top + half, region.bottom - half),
  };
}

/** A lens's reticle and body centers in client px, from the scene's px drawn through `attachment` in `frame` (see
 *  {@link LensApiRefs.frame}), which an ancestor transform scales. */
export function lensClient<C>(
  scene: LensScene<C>,
  lensId: string,
  frame: HTMLElement | null,
  attachment?: LensAttachment,
): { reticle: LoupePoint; body: LoupePoint } | null {
  const ids = lensIdsOf(scene, `${lensId}:body`);
  const reticle = ids ? scene.get(ids.reticle) : undefined;
  const lens = ids ? scene.get(ids.body) : undefined;
  if (!frame || !reticle || !lens) return null;
  const view = attachment?.view();
  const center = (p: RectPose) =>
    sceneToClient(frame, view, { x: p.x + p.width / 2, y: p.y + p.height / 2 });
  return {
    reticle: center(effectivePose(scene, reticle)),
    body: center(effectivePose(scene, lens)),
  };
}

/**
 * The lens the lens actions act on, held in a ref so a chrome toggle's focus lands before its action reads it.
 * `LensOverlay` reports through `onFocusLens` both the chrome's focus and every selection the lens canvas makes.
 */
export function useLensFocus() {
  const focus = useRef<string | null>(null);
  const onFocusLens = useCallback((lensId: string | null) => {
    focus.current = lensId;
  }, []);
  return { focus, onFocusLens };
}

/** What {@link createLensApi} reads as it acts: the lab body, the last pointer, the focused lens and the sources. */
export interface LensApiRefs<C> {
  body: RefObject<HTMLElement | null>;
  /** The element whose px the scene holds: the surface container the lens canvas covers, which is the lab body's
   *  over layer under a lab's own surface and a host's container under an outer one. Default `body`. */
  frame?: RefObject<HTMLElement | null>;
  /** The camera the host's `<LensOverlay>` draws the scene through, the same one it is passed. Default none. */
  attachment?: LensAttachment;
  pointer: RefObject<LoupePoint | null>;
  focus: RefObject<string | null>;
  sources: RefObject<LensSources<C>>;
  /** Opens the compare menu on a lens; a host with none leaves it out. */
  compare?: RefObject<((lensId: string) => void) | null>;
  /** Whether the host draws its own readouts, Token and Contrast, through `<LensOverlay renderReadouts>`. Default
   *  false, which disables their actions. */
  readouts?: boolean;
}

/** The lens API a host drives: the lens actions' API, and a lens latched on to follow the pointer. */
export interface LensApi<C> extends LensActionApi<C> {
  /** On, opens a Glass lens that follows the pointer, the one the quick key opens, unless one is latched already;
   *  off, closes it. Each is one undo step. */
  latchGlass(on: boolean): void;
  latched(): string | null;
  heldPose(lensId: string): { id: string; pose: RectPose } | null;
  /** Lets go of every Follow hold and every listener this api put on the scene, leaving the scene's lenses as they
   *  are; after it, calls that would write or hold do nothing. A host whose scene outlives the api calls it when it
   *  drops the api. */
  dispose(): void;
}

/**
 * The latched lens: `open` puts one up, `close` takes it down. It is forgotten for good once it is gone, so a redo
 * that brings it back brings it back unlatched.
 */
function createLatch<C>(
  scene: LensScene<C>,
  open: () => string | null,
  close: (lensId: string) => void,
): Pick<LensApi<C>, 'latched' | 'latchGlass'> & { dispose(): void } {
  let disposed = false;
  let latched: string | null = null;
  let unwatch: (() => void) | null = null;
  const setLatched = (lensId: string | null) => {
    unwatch?.();
    unwatch = null;
    latched = lensId;
    if (lensId === null) return;
    unwatch = scene.subscribe(() => {
      if (latched !== null && !settingsOf(scene, latched)) setLatched(null);
    });
  };
  // Read through the scene too: a listener told before the watch above still sees the lens gone.
  const up = () => (latched !== null && settingsOf(scene, latched) ? latched : null);
  return {
    latched: up,
    latchGlass(on) {
      if (disposed) return;
      const lensId = up();
      // Latched inside the open's batch, so a listener told the lens is up already finds it latched.
      if (on && lensId === null) scene.batch('open quick lens', () => setLatched(open()));
      else if (!on && lensId !== null) {
        setLatched(null);
        close(lensId);
      }
    },
    dispose() {
      disposed = true;
      setLatched(null);
    },
  };
}

/** The Follow holds an api keeps: each held lens's pose override, published again as its aim, size or camera moves. */
function createFollowHolds<C>(
  scene: LensScene<C>,
  attachment: LensAttachment | undefined,
  frameOf: () => HTMLElement | null,
  toScene: (client: LoupePoint, frame: HTMLElement) => LoupePoint | null,
) {
  // Each held lens, and the aim it was held under: the hold is on the node that aim moves. The pointer is kept in
  // client px, so a camera move re-projects a pointer that has not moved.
  const holds = new Map<
    string,
    {
      hold: PoseHold<RectPose>;
      aim: string | undefined;
      client: LoupePoint;
      /** The pose this hold last published, and on which node. */
      set?: { id: string; pose: RectPose };
    }
  >();
  let disposed = false;
  // Subscribed only while a lens is held, so an api a host drops leaves no listener on a scene that outlives it.
  let unsubscribe: (() => void) | null = null;
  const release = (lensId: string) => {
    holds.get(lensId)?.hold.drop();
    holds.delete(lensId);
    if (holds.size === 0) {
      unsubscribe?.();
      unsubscribe = null;
    }
  };
  // An undo, a redo or a write from outside the actions can also change a held lens's aim, a new factor or a body's
  // previewed resize the size of the patch a held reticle marks, and the host's camera where a still pointer lands.
  const refresh = () => {
    for (const [lensId, { aim }] of [...holds]) {
      if (settingsOf(scene, lensId)?.aim !== aim) release(lensId);
      else hold(lensId);
    }
  };
  const watch = () => {
    if (unsubscribe !== null) return;
    const offs = [
      scene.subscribe(refresh),
      scene.overrides.subscribe(refresh),
      attachment?.subscribe(refresh),
    ];
    unsubscribe = () => {
      for (const off of offs) off?.();
    };
  };
  const hold = (lensId: string) => {
    const held = holds.get(lensId);
    const frame = frameOf();
    const at = held && frame && toScene(held.client, frame);
    const aimed = at && aimAt(scene, lensId, at);
    if (!held || !aimed) return;
    // Against this hold's own pose, not the folded one: another writer's matching pose would leave it unpublished.
    if (held.set?.id === aimed.id && samePose(held.set.pose, aimed.pose)) return;
    held.set = aimed;
    held.hold.set([[aimed.id as never, aimed.pose]]);
  };
  return {
    follow(lensId: string, client: LoupePoint) {
      const frame = frameOf();
      const at = !disposed && frame ? toScene(client, frame) : null;
      if (at === null || aimAt(scene, lensId, at) === null) return;
      const held = holds.get(lensId);
      if (held) held.client = client;
      else
        holds.set(lensId, {
          hold: scene.overrides.hold(),
          aim: settingsOf(scene, lensId)?.aim,
          client,
        });
      watch();
      hold(lensId);
    },
    release,
    heldPose: (lensId: string) => holds.get(lensId)?.set ?? null,
    dispose() {
      disposed = true;
      for (const lensId of [...holds.keys()]) release(lensId);
    },
  };
}

/** The lens API the lens actions drive, in client px at its edges and the scene's px, through its camera, inside. */
export function createLensApi<C>(scene: LensScene<C>, refs: LensApiRefs<C>): LensApi<C> {
  let next = 0;
  let disposed = false;
  const frameOf = () => refs.frame?.current ?? refs.body.current;
  const toScene = (client: LoupePoint, frame: HTMLElement) =>
    clientToScene(frame, refs.attachment?.view(), client);
  const holds = createFollowHolds(scene, refs.attachment, frameOf, toScene);
  const apply = (ops: readonly Op[]) => {
    if (!disposed && ops.length > 0) sceneToAdapter(scene).applyOps([...ops], 'lens');
  };
  // A host's scene may outlive an api built over it, so an id is minted past the lenses it already holds.
  const mint = () => {
    let lensId: string;
    do lensId = `lens-${next++}`;
    while (
      lensIdsOf(scene, `${lensId}:body`) !== null ||
      lensIdsOf(scene, `${lensId}:reticle`) !== null
    );
    return lensId;
  };
  const current = () => {
    const focused = refs.focus.current;
    if (focused !== null && settingsOf(scene, focused)) return focused;
    return lensesOf(scene).at(-1)?.lensId ?? null;
  };
  /** The lens the actions act on and where it aims, for a source that answers for what lies under a lens. */
  const aimOf = (): LensSampler | undefined => {
    const lensId = current();
    const frame = frameOf();
    const at = lensId === null ? null : lensClient(scene, lensId, frame, refs.attachment);
    return lensId !== null && at
      ? { lensId, reticle: at.reticle, doc: frame?.ownerDocument }
      : undefined;
  };
  const latch = createLatch(
    scene,
    () => openGlass(api),
    (lensId) => closeLens(api, lensId),
  );
  const api: LensApi<C> = {
    scene,
    current,
    apply,
    add(at) {
      const body = refs.body.current;
      const frame = frameOf();
      const count = lensesOf(scene).length;
      if (disposed || !body || !frame || count >= MAX_LENSES) return null;
      const region = regionOf(body, frame, refs.attachment?.view());
      if (!region) return null;
      const client = at ?? refs.pointer.current;
      const reticle = client
        ? toScene(client, frame)
        : { x: (region.left + region.right) / 2, y: (region.top + region.bottom) / 2 };
      if (!reticle) return null;
      const lensId = mint();
      apply(addLensOps(scene, lensId, { body: bodyBeside(reticle, region, count), reticle }));
      refs.focus.current = lensId;
      return lensId;
    },
    follow(client, named) {
      const lensId = named ?? current();
      if (lensId !== null) holds.follow(lensId, client);
    },
    heldPose: holds.heldPose,
    unfollow: holds.release,
    sourceAvailable: (kind: LensSourceKind) => sourceStatus(refs.sources.current[kind], aimOf()),
    readoutAvailable: (readout: LensReadout) =>
      readoutStatus(readout, refs.readouts ?? false, refs.sources.current, aimOf()),
    // Read on each use: a host's menu ref is null while its menu is unmounted.
    get openCompareMenu() {
      return refs.compare?.current
        ? (lensId: string) => refs.compare?.current?.(lensId)
        : undefined;
    },
    latched: latch.latched,
    latchGlass: latch.latchGlass,
    dispose() {
      disposed = true;
      holds.dispose();
      latch.dispose();
    },
  };
  return api;
}
