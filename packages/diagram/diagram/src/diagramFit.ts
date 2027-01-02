/**
 * How `DiagramView` frames its diagram: the fit it opens on, and the fits that
 * replace it — a settled layout run, specs that no longer fit in view, or a
 * call to `fit()` — each applied only while the view is still the last fit,
 * except `fit()`, which takes the view back.
 */
import {
  RIGID_POSE_COMPOSITION, axisAlignedBounds, worldPosesOf, clampView, fitViewToBounds, viewportWorldRect,
  type RectPose, type SceneCanvasApi,
} from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import { unionRects, growRect, type FramedRect as Bounds, type View } from '@weasel-js/geom';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { isBodyOrRegion } from './bodyNode';
import { diagramEdgeOf } from './edgeTrait';
import { diagramClusterOf } from './clusterBox';
import { diagramContainerOf } from './containers/trait';
import type { DiagramSpec } from './dataTypes';
import { edgeDerivePath } from './edge';
import { grownBy } from './footprint';
import { labelDerivePose } from './label';
import { diagramLabelOf } from './labelTrait';
import { specDeps } from './specWorld';
import { diagramNodeOf } from './trait';

/** A spec, or a scene node at the world pose it is drawn at. */
export type FitNode = { id?: string; kind: string; pose: unknown; data: unknown; parent?: string | null; dependsOn?: readonly unknown[] | 'children' };

/** How `fitDiagram` frames a diagram in its box. */
export interface DiagramFit {
  /** The smallest scale a fit takes, below which the diagram overflows its box. Above 1, it raises `maxScale`'s default
   *  with it. */
  minScale?: number;
  /** The largest scale a fit takes, over `minScale` where they disagree; by default the larger of 1 and `minScale`, so
   *  a small diagram is not enlarged past what `minScale` asks. */
  maxScale?: number;
  /** Which part of a diagram that overflows its box shows: its middle (`'center'`, the default) or its left or top edge. */
  anchor?: 'center' | 'start';
  /** The space kept clear around the diagram, in CSS pixels; 16 by default. */
  padding?: number;
  /** A world rect every fit is kept inside, as `SceneCanvas` keeps every view inside its `viewBounds`. */
  bounds?: Bounds;
}

/** The space a fit keeps clear around a diagram, in CSS pixels, and a bounded view's margin in world units. */
export const DEFAULT_FIT_PADDING = 16;

/** The world rect every node box as drawn, turned or not, with its port labels, cluster box, route point and edge label takes, and
 *  `extra`, or `null` for none. */
function diagramBounds(specs: readonly FitNode[], extra?: Bounds): Bounds | null {
  const world = worldPosesOf(specs as never, RIGID_POSE_COMPOSITION) as Map<string, RectPose>;
  const boxes: Bounds[] = specs.filter((s) => isBodyOrRegion(s) || diagramClusterOf(s) !== null)
    .map((s) => {
      const box = (world.get(s.id ?? '') ?? s.pose) as RectPose;
      // Grown in its own frame, then taken as drawn: a turned body reaches past its unturned box.
      return axisAlignedBounds(diagramContainerOf(s) === null ? { ...box, ...grownBy(box, diagramNodeOf(s as never)?.margin) } : box);
    });
  for (const s of specs) {
    const edge = diagramEdgeOf(s);
    for (const p of [...(edge?.waypoints ?? []), ...(edge?.route ?? [])]) boxes.push({ x: p.x, y: p.y, width: 0, height: 0 });
  }
  boxes.push(...edgeLabelBoxes(specs, world));
  if (extra !== undefined) boxes.push(extra);
  return unionRects(boxes);
}

const edgePathOf = edgeDerivePath<RectPose>();
const labelPoseOf = labelDerivePose<RectPose>();

/** Where each edge label draws, stationed on its edge's route as the scene stations it: a spec's own pose is
 *  only a placeholder at the origin. */
function edgeLabelBoxes(specs: readonly FitNode[], world: ReadonlyMap<string, RectPose>): RectPose[] {
  const labels = specs.filter((s) => diagramLabelOf(s) !== null);
  if (labels.length === 0) return [];
  const dep = specDeps(specs as readonly DiagramSpec[], world);
  const out: RectPose[] = [];
  for (const label of labels) {
    const edge = dep(Array.isArray(label.dependsOn) ? label.dependsOn[0] : undefined);
    if (edge === undefined) continue;
    const ends = edge.node.dependsOn;
    const path = edgePathOf(edge.node, Array.isArray(ends) ? ends.map(dep) : []);
    const pose = path === null ? null : labelPoseOf(label as { pose: RectPose; data: unknown }, [{ ...edge, path }]);
    if (pose !== null) out.push(pose);
  }
  return out;
}

/** The view `DiagramView` opens on: every node box, cluster box, route and label in view, never above
 *  `maxScale` (default 1, or `minScale` where that is larger) and never below `minScale`. `extra` is further bounds to take in, such as the
 *  pages'. Takes specs, or a scene's nodes at the poses they are drawn at. */
export function fitDiagram(
  specs: readonly FitNode[],
  size: { width: number; height: number },
  fit: DiagramFit = {},
  extra?: Bounds,
): View | undefined {
  const bounds = diagramBounds(specs, extra);
  if (bounds === null) return undefined;
  const view = fitViewToBounds(bounds, size, { x: 0, y: 0, scale: { x: 1, y: 1 } }, {
    maxScale: fit.maxScale ?? Math.max(1, fit.minScale ?? 1),
    ...(fit.minScale !== undefined ? { minScale: fit.minScale } : {}),
    ...(fit.anchor !== undefined ? { anchor: fit.anchor } : {}),
    padding: fit.padding ?? DEFAULT_FIT_PADDING,
  });
  if (view === null) return undefined;
  // Clamped here as the canvas would clamp it, so the view the canvas holds is the fit itself, and
  // a later fit still sees the view as untouched.
  return fit.bounds === undefined ? view : clampView(view, fit.bounds, size);
}

/** The world rect a bounded diagram's view stays inside: everything {@link fitDiagram} frames, and `extra`,
 *  with `padding` world units around them; `undefined` for an empty diagram. */
export function diagramViewBounds(specs: readonly FitNode[], padding: number, extra?: Bounds): Bounds | undefined {
  const b = diagramBounds(specs, extra);
  return b === null ? undefined : growRect(b, padding);
}

/** `current()`'s nodes, which are already at world poses: a `parent` left on would fold the
 *  container's pose in again. */
export const worldNodesOf = (current: () => readonly FitNode[]): FitNode[] => current().map((n) => ({ ...n, parent: null }));

const IDENTITY: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const sameView = (a: View, b: View) =>
  a.x === b.x && a.y === b.y && a.scale.x === b.scale.x && a.scale.y === b.scale.y;

/** Whether `inner` lies inside what `view` shows of a `size` box. */
function inView(inner: Bounds, view: View, size: { width: number; height: number }): boolean {
  const shown = viewportWorldRect(view, size);
  return inner.x >= shown.x && inner.y >= shown.y
    && inner.x + inner.width <= shown.x + shown.width && inner.y + inner.height <= shown.y + shown.height;
}

export interface DiagramFitting {
  /** The fit the canvas opens on, before anything replaces it. */
  defaultView: View | undefined;
  /** Fit the diagram as it now stands, if the view is still the last fit, kept inside `bounds` when
   *  given rather than the fit's own. */
  settle: (bounds?: Bounds) => void;
  /** Fit the diagram as it now stands, whatever the view is. */
  fitNow: () => void;
}

export function useDiagramFit(args: {
  canvasRef: RefObject<SceneCanvasApi | null>;
  specs: readonly FitNode[];
  /** The nodes as they stand now, at the world poses they are drawn at; any `parent` is ignored. */
  current: () => readonly FitNode[];
  controlled: boolean;
  size: { width: number; height: number };
  fit: DiagramFit;
  /** Further bounds every fit takes in, such as the pages'. */
  extra: Bounds | undefined;
  /** When new specs refit a view still on its last fit: only once they run past it (`'overflow'`,
   *  the default), or on every change (`'always'`). */
  refit?: 'overflow' | 'always';
}): DiagramFitting {
  const { canvasRef, specs, controlled, size, fit, extra } = args;
  // A filling canvas is 0 × 0 until measured, and no box to fit into.
  const unsized = size.width === 0 || size.height === 0;
  // The nodes as drawn, so a fit after a live layout run frames where they stand rather than where the specs put
  // them; unclamped, so a later fit is keyed to the fit options and not the bounds.
  const opening = useMemo(
    () => (controlled || unsized ? undefined : fitDiagram(worldNodesOf(args.current), size, { ...fit, bounds: undefined }, extra)),
    // A later `specs` is the refit check's to answer, and `current` reads the scene as it stands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [controlled, unsized, size.width, size.height, fit.minScale, fit.maxScale, fit.anchor, fit.padding, extra],
  );
  // A later fit holds until the box or a fit option changes.
  const [later, setLater] = useState<{ view: View | undefined; over: View | undefined } | null>(null);
  const chosen = later !== null && later.over === opening ? later.view : opening;
  // Kept inside `fit.bounds` as they stand, as the canvas keeps its view, so the canvas's view stays the fit.
  const { x: bx, y: by, width: bw, height: bh } = fit.bounds ?? {};
  const inBounds = (view: View | undefined) => (view === undefined || fit.bounds === undefined ? view : clampView(view, fit.bounds, size));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const defaultView = useMemo(() => inBounds(opening), [opening, bx, by, bw, bh]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const target = useMemo(() => inBounds(chosen), [chosen, bx, by, bw, bh, size.width, size.height]);
  const fitted = useRef(target);
  const opts = useLatest({ controlled, unsized, size, fit, extra, opening, current: args.current, refit: args.refit ?? 'overflow' });

  useEffect(() => {
    const canvas = canvasRef.current;
    const was = fitted.current;
    if (canvas === null || target === undefined || was === target) return;
    // A view the user has panned or zoomed off its fit is theirs to keep. The canvas may have moved the fit itself,
    // into the bounds or box that changed with this target.
    const last = was ?? IDENTITY;
    const { fit: { bounds }, size: box } = opts.current;
    const shown = canvas.getView();
    if (!sameView(shown, last) && !(bounds !== undefined && sameView(shown, clampView(last, bounds, box)))) return;
    fitted.current = target;
    canvas.setView(target);
  }, [canvasRef, target, opts]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const { controlled: c, unsized: u, size: box, fit: f, extra: more, opening: over, refit } = opts.current;
    const canvas = canvasRef.current;
    const bounds = diagramBounds(specs, more);
    if (c || u || canvas === null || bounds === null) return;
    if (refit === 'overflow' && inView(bounds, canvas.getView(), box)) return;
    setLater({ view: fitDiagram(specs, box, f, more), over });
  }, [specs, canvasRef, opts]);

  return useMemo(() => {
    const now = (bounds?: Bounds) => {
      const { size: box, fit: f, extra: more, current } = opts.current;
      return fitDiagram(worldNodesOf(current), box, bounds === undefined ? f : { ...f, bounds }, more);
    };
    return {
      defaultView,
      settle: (bounds?: Bounds) => {
        if (opts.current.controlled || opts.current.unsized) return;
        setLater({ view: now(bounds), over: opts.current.opening });
      },
      fitNow: () => {
        const canvas = canvasRef.current;
        // Unmeasured, the opening fit lands once the box is.
        if (canvas === null || opts.current.unsized) return;
        const view = now();
        if (view === undefined) return;
        fitted.current = view;
        canvas.setView(view);
      },
    };
  }, [defaultView, canvasRef, opts]);
}

/** The world rect a `bounded` view stays inside: the specs' {@link diagramViewBounds}, taking in
 *  where a settled layout run left the nodes until the specs or the bounds change.
 *  `settleBounds` takes in where the nodes stand now and returns the result, for the settle fit. */
export function useDiagramViewBounds(
  bounded: boolean,
  specs: readonly FitNode[],
  current: () => readonly FitNode[],
  padding: number,
  extra: Bounds | undefined,
): { viewBounds: Bounds | undefined; settleBounds: () => Bounds | undefined } {
  const specBounds = useMemo(
    () => (bounded ? diagramViewBounds(specs, padding, extra) : undefined),
    [bounded, specs, padding, extra],
  );
  const [settled, setSettled] = useState<{ over: Bounds; bounds: Bounds } | null>(null);
  const viewBounds = settled !== null && settled.over === specBounds ? settled.bounds : specBounds;
  const settleBounds = (): Bounds | undefined => {
    if (specBounds === undefined) return undefined;
    const live = diagramViewBounds(worldNodesOf(current), padding, extra);
    const bounds = live === undefined ? specBounds : unionRects([specBounds, live]) ?? specBounds;
    setSettled({ over: specBounds, bounds });
    return bounds;
  };
  return { viewBounds, settleBounds };
}
