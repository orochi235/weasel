import type { NodeId } from '../scene/types';
import type { RungId } from '../scene/nodeLod';
import type { ModifierState } from '../modifierState';
import type { Bounds } from '../viewport/fitViewToBounds';
import type { ChromeColorReader } from './chromeColors';
import { unionAabb } from 'core/geometry/unionBounds';

export type { Bounds };

/** Nothing selected, nothing resolvable — what a caller reads before a
 *  surface has attached, or where chrome state has no owner. */
export const EMPTY_CHROME_STATE: ChromeState = {
  selection: [],
  multiActive: false,
  boundsOf: () => null,
  unionBounds: null,
  modifiers: { alt: false, shift: false, meta: false, ctrl: false },
};

/**
 * Read-only state that affordances consult on every render and hit-test
 * call. Built via `buildChromeState` and held across renders, so affordances
 * must not cache anything they read from it.
 */
export interface ChromeState {
  /** Currently selected ids. Live; reflects useSelection's React state,
   *  less any on a layer this view does not paint. */
  readonly selection: readonly NodeId[];
  /** True when the canvas is in multi-mode AND >= 2 ids are selected, and
   *  still >= 2 once `selection` drops the ones this view does not paint. */
  readonly multiActive: boolean;
  /** Bounds for any selection member id. Honors active-tool overlay state
   *  (move/resize/rotate ghosts → ghost bounds; otherwise → committed
   *  pose bounds). Returns null for unknown ids or ids whose bounds aren't
   *  computable. */
  boundsOf(id: string): Bounds | null;
  /** Multi-union AABB when `multiActive`. Recomputed from `boundsOf` over
   *  every selected id on each read, expanding rotated members to the extent
   *  of their ink; null otherwise. */
  readonly unionBounds: Bounds | null;
  /** Active modifier state at the moment of the call. */
  readonly modifiers: ModifierState;
  /** True iff the node's pose-descriptor declares it can carry a rotation.
   *  Affordances consult this to decide whether to expose rotate cursors /
   *  drag-bands. Defaults to `true` when the descriptor doesn't declare
   *  (back-compat) or when the id is unknown — the rotation gesture will
   *  no-op visually for poses without AABB fields, but the affordance
   *  doesn't lie about the cursor. Optional on the interface so unit-test
   *  call sites that construct `ChromeState` by hand keep compiling;
   *  affordances should treat an absent predicate as "true". */
  canRotate?(id: string): boolean;
  /** Whether a scene layer reaches the screen in the view this state was
   *  built for — its `layerVisibility` / `layerOrder`, as `ViewApi` answers
   *  it. Absent: the view paints every layer the scene shows. An affordance
   *  that reads it puts no chrome on a node whose layer it says `false` to. */
  layerIsPainted?(layerId: string): boolean;
  /** Where a scene layer comes in the order this view paints them, a higher rank over a lower one, or `undefined`
   *  for one it does not paint. Layers of one rank are painted together, in the scene's order. Absent: the view
   *  paints every layer in the scene's order. */
  layerRank?(layerId: string): number | undefined;
  /** A reader of how this view draws each node now: the level-of-detail rung, `'full'` for a node with one, or `null`
   *  for one not drawn, at `'none'` or inside a container drawn as one item. Read it once per hit test or draw and ask
   *  it of each node: an affordance on a node it answers `null` for would be grabbed where nothing shows. Absent: the
   *  view draws everything in full. */
  drawnNow?(): (id: string) => RungId | null;
  /** A chrome role's color in this view, from the theme it sits under. Read it through `chromeColorFrom`, which
   *  answers the role's fallback where this is absent. */
  chromeColor?: ChromeColorReader;
}

export interface BuildChromeStateArgs {
  selection: readonly NodeId[];
  multiActive: boolean;
  effectiveBoundsOf: (id: string) => Bounds | null;
  modifiers: ModifierState;
  /** Optional rotation-support predicate. When omitted, `canRotate` returns
   *  `true` for every id — preserves pre-existing affordance behavior for
   *  unit-test call sites that don't wire pose-descriptor capability. */
  canRotate?: (id: string) => boolean;
  layerIsPainted?: (layerId: string) => boolean;
  layerRank?: (layerId: string) => number | undefined;
  drawnNow?: ChromeState['drawnNow'];
  chromeColor?: ChromeState['chromeColor'];
  /** The scene layer a selected id is painted on. With `layerIsPainted`,
   *  drops from `selection` every id this view does not paint. */
  layerOf?: (id: string) => string | undefined;
}

/** Whether chrome goes on something painted on `layer`, as `gate` — a
 *  `ChromeState`, a `ViewApi` — says. No layer, or no gate: it does. */
export function paintsLayer(
  gate: { layerIsPainted?(layerId: string): boolean } | null | undefined,
  layer: string | undefined,
): boolean {
  return layer === undefined || gate?.layerIsPainted?.(layer) !== false;
}

export function buildChromeState(args: BuildChromeStateArgs): ChromeState {
  const { effectiveBoundsOf, modifiers, canRotate, layerIsPainted, layerOf } = args;
  const gate = { ...(layerIsPainted ? { layerIsPainted } : {}) };
  // Read per call, like `unionBounds`: the view's layer settings change under a memoized state.
  const shown = (): readonly NodeId[] => {
    if (!layerIsPainted || !layerOf) return args.selection;
    const kept = args.selection.filter((id) => paintsLayer(gate, layerOf(id)));
    return kept.length === args.selection.length ? args.selection : kept;
  };
  const multi = (): boolean => {
    const ids = shown();
    return args.multiActive && (ids === args.selection || ids.length > 1);
  };
  return {
    get selection() { return shown(); },
    get multiActive() { return multi(); },
    boundsOf: effectiveBoundsOf,
    modifiers,
    canRotate: canRotate ?? (() => true),
    ...gate,
    ...(args.layerRank ? { layerRank: args.layerRank } : {}),
    ...(args.drawnNow ? { drawnNow: args.drawnNow } : {}),
    ...(args.chromeColor ? { chromeColor: args.chromeColor } : {}),
    // Not cached: the state is memoized across renders, and poses move under
    // it (a committed move, a live preview) without any of its inputs changing.
    get unionBounds() {
      if (!multi()) return null;
      return unionAabb(shown().map((id) => effectiveBoundsOf(id)));
    },
  };
}
