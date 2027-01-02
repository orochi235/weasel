/**
 * How far each container's content is scrolled: view state, never document.
 *
 * A scroll offset is part of the frame a container gives its children, so the
 * document never moves: a child keeps its stored pose and is shown moved by
 * minus the offset. Only the view-side fold reads it — painting, picking,
 * selection chrome, previews and gestures, through `scrolledFrames` — while
 * the layout pass and every writer that stores a pose fold through the
 * unscrolled frame.
 */
import { createEmitter, createPart } from '@weasel-js/registry';
import { poseEditsOf, type PoseAdapter, type PoseComposition, type ScrollOffset } from '../posing/composeFrame';
import { isDocument } from '../saving/documentOf';
import type { NodeId } from '../types';

/** The scene's scroll offsets, one per scrolled container. */
export interface ScrollOffsets {
  /** How far `id`'s content is scrolled, or `undefined` when it is not. */
  get(id: NodeId): ScrollOffset | undefined;
  /** Scroll `id`'s content to `offset`. `null`, or an offset of zero on every
   *  axis, unscrolls it. Throws a `RangeError` on an axis that is not finite or when the live node has no frame. */
  set(id: NodeId, offset: ScrollOffset | null): void;
  /** The scrolled containers. */
  ids(): IterableIterator<NodeId>;
  /** Unscroll everything. */
  clearAll(): void;
  subscribe(listener: () => void): () => void;
  /** Bumped by every change, for a cache keyed on what the view shows. */
  getGeneration(): number;
}

/** The scroll store a `Scene` carries. */
export interface SceneScroll {
  /** How far each container's content is scrolled. Like the selection,
   *  editing-session state: the scene's own session's, or an `EditingSession`'s
   *  own. Never document content, never recorded or serialized, and it does not
   *  bump the scene's version. */
  readonly scroll: ScrollOffsets;
}

/** Build an empty {@link ScrollOffsets}. `announce` runs its subscribers' notice: at once by default, or, for a
 *  scene's, once the edit that made the change has landed whole, as a preview's notice is. */
export function createScrollOffsets(
  announce: (emit: () => void) => void = (emit) => emit(),
  hasFrame: (id: NodeId) => boolean = () => true,
): ScrollOffsets {
  const offsets = new Map<NodeId, ScrollOffset>();
  const listeners = createEmitter();
  let generation = 0;
  const changed = (): void => {
    generation++;
    announce(listeners.emit);
  };
  return {
    get: (id) => hasFrame(id) ? offsets.get(id) : undefined,
    set(id, offset) {
      if (offset !== null && ![offset.x, offset.y, offset.z ?? 0].every(Number.isFinite)) {
        throw new RangeError(`scroll: offset ${JSON.stringify(offset)} for "${id}" is not finite on every axis`);
      }
      const held = offsets.get(id);
      if (offset === null || (offset.x === 0 && offset.y === 0 && !offset.z)) {
        if (held === undefined) return;
        offsets.delete(id);
      } else {
        if (!hasFrame(id)) throw new RangeError(`scroll: "${id}" does not define a frame`);
        if (held !== undefined && held.x === offset.x && held.y === offset.y && (held.z ?? 0) === (offset.z ?? 0)) return;
        // Read by name, not spread: a point class keeps its coordinates on getters a spread does not copy.
        offsets.set(id, offset.z === undefined ? { x: offset.x, y: offset.y } : { x: offset.x, y: offset.y, z: offset.z });
      }
      changed();
    },
    *ids() {
      for (const id of offsets.keys()) if (hasFrame(id)) yield id;
    },
    clearAll() {
      if (offsets.size === 0) return;
      offsets.clear();
      changed();
    },
    subscribe: listeners.subscribe,
    getGeneration: () => generation,
  };
}

/** A composition that can scroll: `scroll` is a method of it and may read `this`. */
type Scrolling<TPose> = PoseComposition<TPose> & { scroll: NonNullable<PoseComposition<TPose>['scroll']> };
const memos = createPart((_composition: object) => new WeakMap<object, WeakMap<ScrollOffset, { edits: number; out: unknown }>>());

/** `composition.scroll(frame, offset)`, answering the same object while the frame and the
 *  offset objects are the same and the frame has not been edited in place: a
 *  paint memo keys on the pose a child is composed to, and an unchanged child
 *  in an unscrolled-since container must keep its key from one walk to the next. Kept per composition, not per
 *  method, since two compositions sharing a prototype's `scroll` answer it by their own settings. */
function memoScroll<TPose>(composition: Scrolling<TPose>, frame: TPose, offset: ScrollOffset): TPose {
  if (typeof frame !== 'object' || frame === null) return composition.scroll(frame, offset);
  const byFrame = memos(composition);
  let byOffset = byFrame.get(frame);
  if (byOffset === undefined) {
    byOffset = new WeakMap();
    byFrame.set(frame, byOffset);
  }
  const held = byOffset.get(offset);
  const edits = poseEditsOf(frame);
  if (held !== undefined && held.edits === edits) return held.out as TPose;
  const out = composition.scroll(frame, offset);
  byOffset.set(offset, { edits, out });
  return out;
}

/** What `scrolledFrames` reads of a scene. Partial stand-ins without a
 *  `scroll` store read as unscrolled. */
export interface ScrollSource<TPose> {
  readonly overrides?: unknown;
  readonly scroll?: ScrollOffsets;
  get?(id: NodeId): { scrollWithParent?: boolean } | undefined;
  readonly composition?: PoseComposition<TPose>;
}

/**
 * The view-side fold's `PoseAdapter.childFrame` over `scene`: each scrolled
 * container's frame moved by its offset. `undefined` when the scene has no
 * scroll store, its composition cannot scroll, or it is a `documentOf` view,
 * which reads as the document holds it, so a reader skips the step.
 */
export function scrolledFrames<TPose>(
  scene: ScrollSource<TPose>,
  childOf = (id: string) => scene.get?.(id as NodeId),
): ((id: string, world: TPose, child?: string) => TPose) | undefined {
  const store = scene.scroll;
  const composition = scene.composition;
  if (store === undefined || composition?.scroll === undefined) return undefined;
  if (scene.overrides !== undefined && isDocument(scene as { overrides: unknown })) return undefined;
  const scrolling = composition as Scrolling<TPose>;
  return (id, world, child) => {
    const offset = store.get(id as NodeId);
    return offset === undefined || (child !== undefined && childOf(child)?.scrollWithParent === false)
      ? world : memoScroll(scrolling, world, offset);
  };
}

/** Read an unscrolled adapter through the view, applying scroll offsets to its child frames. */
export function viewPoseAdapter<TPose>(scene: ScrollSource<TPose>, adapter: PoseAdapter<TPose>, childOf?: (id: string) => { scrollWithParent?: boolean } | undefined): PoseAdapter<TPose> {
  const childFrame = scrolledFrames(scene, childOf);
  if (childFrame === undefined) return adapter;
  // A spread alone drops the methods a class instance holds on its prototype, so the adapter's own are bound in.
  const { definesFrame } = adapter;
  return {
    ...adapter,
    getPose: (id: string) => adapter.getPose(id),
    getParent: (id: string) => adapter.getParent(id),
    ...(definesFrame === undefined ? {} : { definesFrame: (id: string) => definesFrame.call(adapter, id) }),
    childFrame: (id, world, child) => childFrame(id, adapter.childFrame ? adapter.childFrame(id, world, child) : world, child),
  };
}
