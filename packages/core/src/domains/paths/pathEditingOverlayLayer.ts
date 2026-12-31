/**
 * Screen-space render layer for path-editing chrome — the open path's
 * outline, anchor markers, tangent lines, and control-point dots for a
 * polygon path that is the current edit target, under them whatever marks
 * its path-edit extensions draw. Marker sizes stay constant regardless of zoom.
 */

import type { DrawCommand } from '@weasel-js/renderer';
import type { RenderLayer } from 'core/layers/render';
import {
  type Path, type PolygonPath, type View, asPolygonPath, rectMarkerPath, viewRectToScreen, viewWorldToScreen, type Rect,
} from '@weasel-js/geom';
import type { GesturePreviewSource } from 'canvas/frame/gestureBounds';
import { chromeStateFrom, previewSourcesFrom, isVisibleFrom } from 'canvas/nodeDraw/drawEnvelope';
import { chromeColorFrom } from 'core/selection/chromeColors';
import { paintsLayer } from 'core/selection/chromeState';
import {
  anchorMarkerCommands, pathOverlayStyleOf, type PathEditingOverlayStyle,
} from './anchorMarkers';
import { pathEditTarget, type PathEditExtension, type PathEditMark } from './pathEditExtension';
import type { AnchorMarkerShape } from './pathRepresentation';

export type { PathEditingOverlayStyle } from './anchorMarkers';

/** Options for `createPathEditingOverlayLayer`. Everything is read per frame,
 *  so the layer follows a changing edit target without being rebuilt. */
export interface CreatePathEditingOverlayLayerOptions {
  /** Returns the id of the polygon currently in anchor-edit mode, or null
   *  when no node is being edited. */
  getEditingId(): string | null;
  /**
   * Returns the pose for an id, or null if the node has been deleted.
   * Non-polygon poses are tolerated (the layer no-ops on them).
   *
   * `previews` are the drawing view's in-flight preview surfaces, so an
   * anchor dragged in one panel does not move in the others. Resolve against
   * them before falling back to the committed pose.
   *
   * Answer in the world of `view`, as supplied by `getPathView` or the drawing camera.
   */
  getPose(id: string, previews: readonly GesturePreviewSource[], view: View): Path | null;
  /** The view that draws the edited path and its marks. Defaults to the drawing camera. */
  getPathView?(id: string, camera: View): View;
  /** The stroke the node paints, answered as `getPose` answers, where it is not the pose `getPose` gives: a node shown
   *  through a representation. Null, or absent, reads as that pose. Asked only when an extension's marks read
   *  `drawnPath`. */
  getDrawnPose?(id: string, previews: readonly GesturePreviewSource[], view: View): Path | null;
  /** The marker of each anchor, by flat index, for a node whose path was
   *  drawn from a form (`PathRepresentation.anchorMarkers`); null, or an
   *  anchor with none, draws a square. Resolve against `previews` as
   *  `getPose` does. */
  getAnchorMarkers?(id: string, previews: readonly GesturePreviewSource[]): readonly (AnchorMarkerShape | null)[] | null;
  /** Flat indices of the selected anchors. Selected anchors render
   *  filled; unselected ones hollow. */
  getSelectedAnchors?(): ReadonlySet<number>;
  /** In-flight anchor-marquee rect in world coords, or null. Drawn as a
   *  rubber band while `areaSelectAnchorsAction` is dragging. */
  getMarquee?(view: View): Rect | null;
  /** The edited node's committed pose and data, which extensions' marks read. */
  getNode?(id: string): { pose: unknown; data: unknown; layer?: string } | null;
  /** The path-edit extensions whose marks are drawn, in order. */
  getExtensions?(): readonly PathEditExtension[];
  /** The screen-px hit radius of the anchors and control handles, which extensions' marks read
   *  (`PathEditTarget.anchorHitPx`): the one `createPathAnchorAffordances` is given. */
  getAnchorHitPx?(): number;
  /** The selected extension mark, or null. */
  getSelectedMark?(): PathEditMark | null;
  /** Optional styling overrides. */
  style?: PathEditingOverlayStyle;
}

const EMPTY_SELECTION: ReadonlySet<number> = new Set();
const ALWAYS = (): boolean => true;

/** Render layer that draws the outline and the anchors and control handles
 *  of the path currently being anchor-edited. Draws nothing when no path is
 *  being edited. */
export function createPathEditingOverlayLayer(
  opts: CreatePathEditingOverlayLayerOptions,
): RenderLayer<unknown> {
  return {
    id: 'path-editing-overlay',
    label: 'Path editing',
    space: 'screen',
    draw: (data, view) => {
      const id = opts.getEditingId();
      if (!id) return [];
      // Chrome-caps gate off the envelope, so paint and the anchor hit-test in
      // `affordanceAt` consult the same rule — otherwise a consumer that hides
      // the chrome still gets grabbable invisible anchors, or vice versa.
      const isVisible = isVisibleFrom(data);
      if (isVisible && !isVisible('path-edit.anchors')) return [];
      const node = opts.getNode?.(id);
      if (!paintsLayer(chromeStateFrom(data), node?.layer)) return [];
      const previews = previewSourcesFrom(data);
      const pathView = opts.getPathView?.(id, view) ?? view;
      const pose = opts.getPose(id, previews, pathView);
      if (!pose || pose.kind !== 'polygon') return [];
      const style = pathOverlayStyleOf(data, opts.style);
      const markers = opts.getAnchorMarkers?.(id, previews) ?? null;

      const selected = opts.getSelectedAnchors?.() ?? EMPTY_SELECTION;
      // Extensions' marks under the markers, which are what a press reaches first.
      const out: DrawCommand[] = [];
      if (node) {
        const mark = opts.getSelectedMark?.() ?? null;
        const anchorHitPx = opts.getAnchorHitPx?.();
        const target = pathEditTarget(id, node, pose as PolygonPath, { scale: pathView.scale, ...(anchorHitPx !== undefined ? { anchorHitPx } : {}) });
        const toScreen = (p: { x: number; y: number }) => viewWorldToScreen(pathView, p);
        let drawn: PolygonPath | undefined;
        const drawnPath = (): PolygonPath => {
          if (drawn) return drawn;
          const own = opts.getDrawnPose?.(id, previews, pathView);
          drawn = own ? asPolygonPath(own) : pose;
          return drawn;
        };
        for (const ext of opts.getExtensions?.() ?? []) {
          if (!ext.marks) continue;
          out.push(...ext.marks({
            ...target, get drawnPath() { return drawnPath(); }, view: pathView, toScreen,
            isVisible: isVisible ?? ALWAYS,
            color: (role) => chromeColorFrom(data, role),
            selected: mark?.owner === ext.id ? mark.index : null,
          }));
        }
      }
      out.push(...anchorMarkerCommands(pose, pathView, selected, style, markers));

      // Marquee rubber band, on top of everything.
      const marquee = opts.getMarquee?.(view);
      if (marquee) {
        const m = viewRectToScreen(view, marquee);
        out.push({
          kind: 'path',
          path: rectMarkerPath(m.x, m.y, m.width, m.height),
          fill: { paint: { kind: 'solid', color: style.marqueeFill } },
          stroke: { paint: { kind: 'solid', color: style.marqueeStroke }, width: 1 },
        });
      }

      return out;
    },
  };
}
