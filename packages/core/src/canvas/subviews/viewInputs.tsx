import type { ColorAtSource } from '../deps/colorAt';
import type { RenderLayer } from 'core/layers/render';
/**
 * What {@link useViewHelpers} needs that belongs to the surface rather than to
 * one view: the adapter, the geometry and the bounds resolver.
 *
 * These are read during a view's render, so they travel as context rather than
 * on the `SurfaceHandle`, which is not attached until an effect runs.
 */
import type { Scene } from 'core/scene/types';
import type { ResizeHandleLayout } from 'interactions/gestures/resizeHandles';
import { createContext, useContext, type ReactNode } from 'react';
import type { UseViewHelpersOptions } from '../viewWiring/useViewHelpers';
import type { SelectionApi } from '@weasel-js/routing';
import type { View } from 'core/viewport/view';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { PlaneMap } from 'core/viewport/parallax';
import type { ChromeCaps } from 'domains/chrome-caps/useChromeCaps';
import type { PickView } from '../SceneCanvas/useScenePickers';
import type { WorldPoint } from '@weasel-js/routing';
import type { SelectionChrome } from '../hitTargets/selectionChrome';
import type { RungId } from 'core/scene/nodeState/nodeLod';

export type { ViewRuleInputs } from 'domains/chrome-caps/useChromeCaps';

/**
 * @internal Provided by the surface, consumed by `<CanvasView>`.
 *
 * The scene-shaped half only. What a gesture is doing right now is read from
 * the asking view's own dispatcher, not from here.
 */
export interface SurfaceViewInputs
  extends Pick<UseViewHelpersOptions<unknown>, 'adapter' | 'geometry'> {
  scene?: Scene<unknown, string, unknown>;
  /** A node's box for chrome, drawn under `view` — the camera of the view
   *  asking, since a node on a parallax plane lands somewhere else in each. */
  boundsOf: ((id: string, view?: View | null) => Bounds | null) | undefined;
  /** How `view`'s world maps into the parallax plane `id` is drawn through,
   *  or null when its layer moves with the camera. */
  planeOfNode?: ((id: string, view?: View | null) => PlaneMap | null) | undefined;
  /** `boundsOf` for `id` drawn at an in-flight `pose`, under `view`. */
  boundsOfPose?: ((id: string, pose: unknown, view?: View | null) => Bounds | null) | undefined;
  /** Every id under a world point, bottom-first. `view` is the view the
   *  point was produced under — a screen-pixel tolerance cannot be converted
   *  without its scale, nor a layer judged without its paint, and the world
   *  point carries neither. */
  pickEvery?: (world: WorldPoint, view?: PickView | null) => string[];
  /** The one id a click resolves to, collapsing parent/child the way the
   *  select tool does. Falls back to `pickEvery`'s last when absent. */
  pickBest?: (world: WorldPoint, view?: PickView | null) => string | null;
  /** A hit node's routing-trait kind, so `target: 'kind:text'` bindings match. */
  kindOfNode?: (id: string) => string | undefined;
  /** The node a double-click on a hit names (`doubleClickTarget`). */
  doubleClickNames?: ((hitId: string) => string) | undefined;
  /** How the view `viewId` names draws each node now: `CanvasProps.drawnNow`. */
  drawnNow?: (viewId: string | null) => (id: string) => RungId | null;
  /** The surface's chrome-caps rule table, evaluated against a view's own
   *  context. */
  chromeCaps?: ChromeCaps;
  /** Inputs the declared views share with the surface's document color sampler. */
  sampling?: Pick<ColorAtSource, 'shaders' | 'imageMinification' | 'flattenTolerance'> & {
    /** The density the surface paints at now. */
    dpr: () => number;
    sampleLayers: readonly RenderLayer<unknown>[] | undefined;
    documentLayers: () => readonly RenderLayer<unknown>[];
  };
  /** The surface's selection, its session's, which every view on it acts on. */
  selectionApi: SelectionApi;
  /** The rotate badge the surface's selection overlay paints, which every
   *  view drawing that overlay has to make grabbable where it is drawn. */
  policy?: import('../hitTargets/selectionChrome').SelectionAffordancePolicy | undefined;
  rotationBadge?: { distancePx: number; sizePx: number } | null;
  /** The surface's resize-handle layout — which handles exist and their hit
   *  radius — so every view grabs exactly the handles the overlay paints. */
  resizeHandles?: ResizeHandleLayout;
  /** What says where the surface's selection chrome is grabbed, which every view hit-tests by. */
  selectionChrome?: SelectionChrome;
}

const ViewInputsContext = createContext<SurfaceViewInputs | null>(null);

/** @internal */
export function ViewInputsProvider(
  { value, children }: { value: SurfaceViewInputs; children: ReactNode },
) {
  return <ViewInputsContext.Provider value={value}>{children}</ViewInputsContext.Provider>;
}

/** The hosting surface's view-helper inputs, or `null` outside one. */
export function useOptionalViewInputs(): SurfaceViewInputs | null {
  return useContext(ViewInputsContext);
}
