/**
 * The path-edit state and its anchor overlay for one canvas surface.
 */
import type { NodeShapes } from 'canvas/shapeTrait/nodeShapeRegistry';
import { useLatest } from '@weasel-js/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PathEditHost, PathEditOpening } from 'canvas/SceneCanvas/pathEditHost';
import type { RenderLayer } from 'core/layers/render';
import { rectFromPlane, viewInPlane, type PlaneMap } from 'core/viewport/parallax';
import type { View } from 'core/viewport/view';
import { liveAnchorMarkers, liveDrawnPath, liveEditablePath, type EditableShape } from './editablePath';
import { shownIn, type NodeFrame } from './nodeFrame';
import { createPathEditingOverlayLayer } from './pathEditingOverlayLayer';
import type { PathEditingOverlaySlotConfig } from 'canvas/layers/layerSlots';
import { createPathEditState, type PathEditState } from './pathEditState';
import type { PathEditExtension } from './pathEditExtension';
import { heldMark } from './selectedMark';

export interface UsePathEditStateOptions {
  /** `<SceneCanvas pathEdit>`. */
  host: PathEditHost | undefined;
  /** `<SceneCanvas defaultPathEdit>`: what the state starts holding. */
  opening?: PathEditOpening;
  /** See `PathEditSource.isAllowed`; absent when no mode registry is wired. */
  isAllowed: (() => boolean) | undefined;
  isSelectedNode: (id: string) => boolean;
  /** The path-edit extensions the canvas's presets bring. */
  extensions: readonly PathEditExtension[];
}

/** One state object for the life of the component, answering from the
 *  options of the last committed render. */
export function usePathEditState(options: UsePathEditStateOptions): PathEditState {
  const live = useLatest(options);
  // A host's state is its owner's: it is opened once this mount commits, never written during a render.
  const hostOpening = useRef(options.host ? options.opening : undefined);
  const [state] = useState(() => {
    const made = createPathEditState({
      host: () => live.current.host,
      isAllowed: () => live.current.isAllowed?.() ?? true,
      isSelectedNode: (id) => live.current.isSelectedNode(id),
      extensions: options.extensions,
    });
    if (options.opening && !options.host) open(made, options.opening);
    return made;
  });
  useLayoutEffect(() => {
    state.reconcileHost();
    return options.host?.subscribe?.(state.reconcileHost);
  }, [state, options.host]);
  useLayoutEffect(() => {
    const opening = hostOpening.current;
    hostOpening.current = undefined;
    if (opening) open(state, opening);
  }, [state]);
  useEffect(() => state.setExtensions(options.extensions), [state, options.extensions]);
  return state;
}

function open(state: PathEditState, opening: PathEditOpening): void {
  state.setEditingId(opening.id, { anchors: new Set(opening.anchors ?? []) });
}

export interface PathEditOverlayInputs {
  /** The committed node for an id, or nothing once it is gone. */
  nodeOf: (id: string) => EditableShape | null | undefined;
  /** How `view`'s world maps into the parallax plane `id` is drawn through. */
  planeOfNode: (id: string, view: View) => PlaneMap | null;
  /** The frame the container above `id` gives its stored pose; absent or
   *  null, the stored pose is world. */
  frameOf?: (id: string) => NodeFrame | null;
  /** The screen-px hit radius of the path's anchors and handles, as the canvas hit-tests them. */
  anchorHitPx: number;
  /** The painters of the scene the nodes are in (`nodeShapesOf(scene)`), which say whether a bare rect pose draws
   *  as that rect. Absent, a rect any scene's painter claims shows no anchors. */
  shapes?: NodeShapes;
}

/** The anchor overlay for `state`, drawn as `config` says. Rebuilt when
 *  `config` or the hit radius changes, so pass a stable one; otherwise it reads `inputs` as of
 *  the last commit and repaints itself when the state changes. */
export function usePathEditOverlayLayer(
  state: PathEditState,
  inputs: PathEditOverlayInputs,
  config?: PathEditingOverlaySlotConfig,
): RenderLayer<unknown> {
  const live = useLatest(inputs);
  const { anchorHitPx } = inputs;
  return useMemo<RenderLayer<unknown>>(() => ({
    ...createPathEditingOverlayLayer({
      // A path in a singular frame takes no edit (`storesEdits`), so it shows no anchors to grab.
      getEditingId: () => {
        const id = state.getEditingId();
        return id && (live.current.frameOf?.(id)?.inverts ?? true) ? id : null;
      },
      getPathView: (id, view) => {
        const plane = live.current.planeOfNode(id, view);
        return plane ? viewInPlane(view, plane) : view;
      },
      getPose: (id, previews) =>
        liveEditablePath(
          id, live.current.nodeOf(id), previews, null, state.getExtensions(),
          live.current.frameOf?.(id) ?? null, live.current.shapes,
        ),
      getDrawnPose: (id, previews) =>
        liveDrawnPath(
          id, live.current.nodeOf(id), previews, null, state.getExtensions(),
          live.current.frameOf?.(id) ?? null, live.current.shapes,
        ),
      getAnchorMarkers: (id, previews) => liveAnchorMarkers(
        id, live.current.nodeOf(id), previews, state.getExtensions(), live.current.frameOf?.(id) ?? null, live.current.shapes,
      ),
      getSelectedAnchors: state.getSelectedAnchors,
      getSelectedMark: () => {
        const id = state.getEditingId();
        return heldMark(state.getSelectedMark(), state.getExtensions(), id ? live.current.nodeOf(id) : null);
      },
      getExtensions: state.getExtensions,
      getAnchorHitPx: () => anchorHitPx,
      getNode: (id) => {
        const node = live.current.nodeOf(id);
        return node ? shownIn(live.current.frameOf?.(id) ?? null, node) : null;
      },
      // Drawn by an action that ran in the edited path's plane.
      getMarquee: (view) => {
        const rect = state.getMarquee();
        const plane = rect ? live.current.planeOfNode(state.getEditingId(), view) : null;
        return rect && plane ? rectFromPlane(plane, rect) : rect;
      },
      ...(config?.style ? { style: config.style } : {}),
    }),
    subscribe: state.subscribe,
  }), [state, live, config, anchorHitPx]);
}
