/** Path anchor, control-handle, and segment affordances, and the parts path-edit extensions add. */

import type { CursorSpec } from '@weasel-js/cursor';
import type { Affordance, AffordanceBinding, AffordanceRegion, CommonAffordanceScratch } from './types';
import { paintsLayer, type ChromeState } from 'core/selection/chromeState';
import { hasCorners, transformPath, type PolygonPath } from '@weasel-js/geom';
import { enumerateAnchors } from 'interactions/actions/edit-anchors/geometry';
import { formInUse } from 'domains/paths/editablePath';
import { drawnSegmentAt, drawnSegmentOutline } from 'interactions/actions/defaults/drawnSegments';
import { fromPlane, toPlane, planeMatrix, planeToPlane, viewInPlane, type PlaneMap } from 'core/viewport/parallax';
import type { View } from 'core/viewport/view';
import { pathEditTarget, type PathEditExtension } from 'domains/paths/pathEditExtension';
import { ANCHOR_HIT_BASE_PX } from 'core/device/targets';
import { SEGMENT_HIT_PX } from 'interactions/actions/defaults/segmentUnder';

/**
 * Live anchor-editing state. The thunk that returns it is called on every
 * pointer event, so it must be cheap (O(1) field reads).
 */
export type AnchorState = AnchorStateBase & (
  | {
    /** The committed pose and data of a node, which extensions' parts read. */
    getNode?(id: string): { pose: unknown; data: unknown; layer?: string } | null;
    extensions?: undefined;
  }
  | {
    /** The committed pose and data of a node, which extensions' parts read. */
    getNode(id: string): { pose: unknown; data: unknown; layer?: string } | null;
    /** The path-edit extensions whose parts are pressed, in order. */
    extensions?: readonly PathEditExtension[];
  }
);

/** The fields every `AnchorState` carries, whether or not it names extensions. */
export interface AnchorStateBase {
  /** Id of the path currently in anchor-edit mode, or `null`. Control handles
   *  are only hittable on the path that is being edited. */
  editingId: string | null;
  /** Current editable path for a node id, in its own plane. Non-polygon values are ignored. */
  getPose(id: string): unknown;
  /** The path whose outline counts as a segment press, when it is not
   *  `getPose`'s: a path drawn from a form, edited through the form's edit
   *  path. */
  getOutline?(id: string): unknown;
  /** How the camera's world maps into the path's plane. */
  planeOf?(id: string): PlaneMap | null;
}

/** Options for the path-anchor affordances. */
export interface PathAnchorAffordanceOptions {
  /** Hit radius (screen-px) for anchor and control points. Default 8. */
  hitRadius?: number;
  /** Segment hit radius in screen pixels. Default 8. */
  segmentHitRadius?: number;
  /** Cursor while hovering a part a path-edit extension adds. Defaults to
   *  `'pointer'`. Anchors and controls carry none: the action a drag on one
   *  would start shows its own, `editAnchors`' pointer or a path-edit tool's. */
  cursor?: CursorSpec;
}

/** What an anchor hit hands to the action that follows. */
export interface AnchorScratch extends CommonAffordanceScratch {
  /** The path the press names. */
  targetId: string;
  /** The edited path as the `editAnchors` dep gave it at the press (`AnchorState.getPose`), so a drag that
   *  starts later can decline when the path changed since, rather than grab whatever anchor holds the index now.
   *  Absent when the anchor state does not give it. */
  pressedPath?: PolygonPath;
  /** Sequential anchor index in path walk order. */
  anchorIndex: number;
  /** Which of the anchor's three grabbable points this is. */
  part: 'anchor' | 'controlIn' | 'controlOut';
}

/** The part of the scratch every path-edit press carries, whichever part of the path it took. */
function pathPress(
  getAnchorState: () => AnchorState | null,
  targetId: string,
): Pick<AnchorScratch, 'targetId' | 'pressedPath'> {
  const raw = getAnchorState()?.getPose(targetId) as PolygonPath | null | undefined;
  return raw?.kind === 'polygon' ? { targetId, pressedPath: raw } : { targetId };
}

/** Chrome-caps id gating the anchor, control, and segment affordances. */
export const PATH_ANCHOR_CHROME_ID = 'path-edit.anchors';

/**
 * Segment, extension-part, anchor, and control affordances for the selected
 * paths, bottom → top.
 *
 * Three affordances rather than one, so that a control handle beats an anchor
 * regardless of which is nearer, the way controls draw on top, and both beat
 * the segment they sit on. Within each, nearest wins. A press on the edited
 * path's outline is a `segment` hit, which the segment bend binds to and a
 * selection move turns down. Anchors, controls, and segments share one id:
 * chrome-caps gates anchor editing as a single piece of chrome. A part a
 * path-edit extension adds (`PathEditExtension.parts`) may name a chrome id of
 * its own as well, so it can be shown apart from the anchors.
 *
 * Order matters — spread this into an affordance list in the returned order.
 */
export function createPathAnchorAffordances(
  getAnchorState: () => AnchorState | null,
  opts: PathAnchorAffordanceOptions = {},
): Affordance[] {
  const { hitRadius = ANCHOR_HIT_BASE_PX, segmentHitRadius = SEGMENT_HIT_PX, cursor = 'pointer' } = opts;

  /** Selected polygon paths, and the one being edited, paired with their node id. */
  const editablePaths = (state: ChromeState): EditablePath[] => {
    const anchorState = getAnchorState();
    if (!anchorState) return [];
    const out: EditablePath[] = [];
    for (const id of withEdited(state.selection, visibleEditingId(state, anchorState))) {
      const pose = anchorState.getPose(id);
      if (!pose || (pose as { kind?: string }).kind !== 'polygon') continue;
      out.push({ id, path: pose as PolygonPath, plane: anchorState.planeOf?.(id) ?? null });
    }
    return out;
  };

  const point = (
    id: string,
    targetId: string,
    x: number,
    y: number,
    scratch: AnchorScratch,
    hitKind: string,
  ): AffordanceRegion => ({
    id,
    // Anchor coordinates are already world space, pose rotation baked in.
    // Anchoring to `null` keeps the framework from applying it twice.
    targetId: null,
    shape: { kind: 'point', x, y, hitRadiusPx: hitRadius },
    hitKind,
    // Read at the press, for the one region it lands on.
    bind: (): AffordanceBinding => ({ initialScratch: { ...scratch, ...pathPress(getAnchorState, targetId) } }),
  });

  const anchors: Affordance = {
    id: PATH_ANCHOR_CHROME_ID,
    regions(state) {
      const editingId = visibleEditingId(state, getAnchorState());
      const out: AffordanceRegion[] = [];
      for (const { id, path, plane } of editablePaths(state)) {
        // `editAnchorsAction` edits whatever path the dep says is in edit
        // mode, ignoring which one was hit — so once a path IS being edited,
        // only its own anchors may claim the press.
        if (editingId !== null && id !== editingId) continue;
        for (const a of enumerateAnchors(path)) {
          const at = plane ? fromPlane(plane, a) : a;
          out.push(point(
            `${id}:anchor:${a.anchorIndex}`,
            id, at.x, at.y,
            { targetId: id, anchorIndex: a.anchorIndex, part: 'anchor' },
            `anchor:${a.anchorIndex}`,
          ));
        }
      }
      return out;
    },
  };

  const controls: Affordance = {
    id: PATH_ANCHOR_CHROME_ID,
    regions(state) {
      const anchorState = getAnchorState();
      const editingId = visibleEditingId(state, anchorState);
      if (editingId === null) return [];
      const out: AffordanceRegion[] = [];
      for (const { id, path, plane } of editablePaths(state)) {
        // Controls are grabbable only on the path actually in edit mode.
        if (id !== editingId) continue;
        for (const a of enumerateAnchors(path)) {
          if (a.controlIn) {
            const at = plane ? fromPlane(plane, a.controlIn) : a.controlIn;
            out.push(point(
              `${id}:controlIn:${a.anchorIndex}`,
              id, at.x, at.y,
              { targetId: id, anchorIndex: a.anchorIndex, part: 'controlIn' },
              `controlIn:${a.anchorIndex}`,
            ));
          }
          if (a.controlOut) {
            const at = plane ? fromPlane(plane, a.controlOut) : a.controlOut;
            out.push(point(
              `${id}:controlOut:${a.anchorIndex}`,
              id, at.x, at.y,
              { targetId: id, anchorIndex: a.anchorIndex, part: 'controlOut' },
              `controlOut:${a.anchorIndex}`,
            ));
          }
        }
      }
      return out;
    },
  };

  const segments = segmentAffordance(getAnchorState, editablePaths, hitRadius, segmentHitRadius);
  return [segments, extensionParts(getAnchorState, hitRadius, cursor), anchors, controls];
}

interface EditablePath {
  id: string;
  path: PolygonPath;
  plane: PlaneMap | null;
}

function segmentAffordance(
  getAnchorState: () => AnchorState | null,
  editablePaths: (state: ChromeState) => EditablePath[],
  anchorHitRadius: number,
  segmentHitRadius: number,
): Affordance {
  function regions(state: ChromeState, press?: { x: number; y: number; view: View }): readonly AffordanceRegion[] {
    const anchorState = getAnchorState();
    const editingId = anchorState?.editingId ?? null;
    if (editingId === null) return [];
    const edited = editablePaths(state).find(({ id }) => id === editingId);
    if (!edited) return [];
    const outline = anchorState?.getOutline?.(editingId) as PolygonPath | null | undefined;
    const path = outline?.kind === 'polygon' ? outline : edited.path;
    const trim = hasCorners(path) && !formInUse(anchorState?.getNode?.(editingId), anchorState?.extensions);
    const { plane } = edited;
    let shape: AffordanceRegion['shape'];
    if (trim && press) {
      const at = plane ? toPlane(plane, press) : press;
      const scale = plane ? viewInPlane(press.view, plane).scale : press.view.scale;
      if (!drawnSegmentAt(path, at.x, at.y, { scale, tolerancePx: segmentHitRadius, anchorTolerancePx: anchorHitRadius })) return [];
      shape = { kind: 'point', x: press.x, y: press.y, hitRadiusPx: segmentHitRadius };
    } else {
      const drawn = trim ? drawnSegmentOutline(path) : path;
      const back = planeToPlane(plane, null);
      shape = {
        kind: 'outline',
        path: back ? (transformPath(drawn, planeMatrix(back), { expandCorners: true }) as PolygonPath) : drawn,
        hitRadiusPx: segmentHitRadius,
      };
    }
    return [{
      id: `${editingId}:segment`,
      targetId: null,
      shape,
      hitKind: 'segment',
      bind: (): AffordanceBinding => ({ initialScratch: pathPress(getAnchorState, editingId) }),
    }];
  }
  return {
    id: PATH_ANCHOR_CHROME_ID,
    regions: (state) => regions(state),
    regionsAt: (state, x, y, view) => regions(state, { x, y, view }),
  };
}

/** The parts path-edit extensions add to the path in edit mode, each pressed
 *  as its own `hitKind`. */
function extensionParts(
  getAnchorState: () => AnchorState | null,
  hitRadius: number,
  cursor: CursorSpec,
): Affordance {
  let warned = false;
  const partRegions = (state: ChromeState, view: View): readonly AffordanceRegion[] => {
    const anchorState = getAnchorState();
    const editingId = visibleEditingId(state, anchorState);
    const extensions = anchorState?.extensions?.filter((e) => e.parts) ?? [];
    if (editingId === null || extensions.length === 0) return [];
    if (!anchorState!.getNode) {
      if (!warned) {
        warned = true;
        console.warn('createPathAnchorAffordances: AnchorState has extensions with parts but no getNode, so no part is offered.');
      }
      return [];
    }
    const plane = anchorState!.planeOf?.(editingId) ?? null;
    const pose = anchorState!.getPose(editingId);
    const node = anchorState!.getNode(editingId);
    if (!node || !pose || (pose as { kind?: string }).kind !== 'polygon') return [];
    const scale = plane ? viewInPlane(view, plane).scale : view.scale;
    const target = pathEditTarget(editingId, node, pose as PolygonPath, { scale, anchorHitPx: hitRadius });
    return extensions.flatMap((ext) => ext.parts!(target).map((part): AffordanceRegion => {
      const at = plane ? fromPlane(plane, part) : part;
      const standoff = plane && part.standoff ? {
        px: part.standoff.px,
        normal: { x: part.standoff.normal.x * plane.scale.x, y: part.standoff.normal.y * plane.scale.y },
      } : part.standoff;
      return {
        id: `${editingId}:${part.hitKind}`,
        targetId: null,
        shape: {
          kind: 'point', x: at.x, y: at.y, hitRadiusPx: part.hitRadiusPx ?? hitRadius,
          ...(standoff ? { standoff } : {}),
        },
        hitKind: part.hitKind,
        ...(part.chromeId ? { chromeId: part.chromeId } : {}),
        cursor,
        bind: (): AffordanceBinding => ({ initialScratch: pathPress(getAnchorState, editingId) }),
      };
    }));
  };
  return { id: PATH_ANCHOR_CHROME_ID, regions: partRegions };
}

/** `selection`, and the path being edited after it when the selection does not hold it: a path edited through the
 *  effect that hides it is edited while the effect is what is selected. */
function withEdited(selection: readonly string[], editingId: string | null): readonly string[] {
  return editingId === null || selection.includes(editingId) ? selection : [...selection, editingId];
}

function visibleEditingId(state: ChromeState, anchors: AnchorState | null): string | null {
  const id = anchors?.editingId ?? null;
  return id !== null && paintsLayer(state, anchors?.getNode?.(id)?.layer) ? id : null;
}
