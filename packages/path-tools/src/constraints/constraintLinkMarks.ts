/**
 * Broken constraint links, drawn wherever the nodes are, path edit or not, and
 * in every view that paints them, through its own camera: a
 * transform or an edit that leaves a link unable to hold shows it until it
 * holds again. Each gets its constraint's mark by the anchor it holds, as
 * path edit draws a conflict, and a dashed line from that anchor to where the
 * link wants it — the other anchor, or the nearest point of the segment —
 * both in the conflict color.
 */
import type { DrawCommand } from '@weasel-js/renderer';
import { nearestOnCubic, PathBuilder, viewWorldToScreen, type ConstraintPoint, type View, type Point } from '@weasel-js/geom';
import {
  canvasKeyFrom, chromeColorFrom, fromPlane, planeMap, sceneLayerPaintedFrom, type CanvasExtensionApi,
  type ContributionDepReader, type RenderLayer, type SurfaceContribution, type AnyScene,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { laidOver, PATH_TOOL_COLORS } from '../chromeColors';
import { constraintGlyphs, type ConstraintGlyphStyle } from './constraintGlyphs';
import { createMarkOccupancy, pointsOnScreen, type MarkOccupancy } from './constraintMarkPlaces';
import { brokenConstraintLinks, type BrokenConstraintLink } from './constraintLinks';

/** Id of the broken-link marks' layer and contribution. */
export const CONSTRAINT_LINK_MARKS_ID = 'path-tools:constraint-link-marks';

const DASH = [4, 3];

/** Where `link` wants its first anchor: its partner anchor, or the point of its segment nearest it, the segment run
 *  the way its path draws it. Null for a segment the paths do not draw, which has no point to want. */
function wanted(link: BrokenConstraintLink, points: readonly ConstraintPoint[]): { from: number; to: Point } | null {
  const c = link.constraint;
  if (c.kind === 'coincident') {
    const [a, b] = c.anchors;
    return points[a] && points[b] ? { from: a, to: points[b] } : null;
  }
  if (c.kind !== 'onPath') return null;
  const p = points[c.anchor];
  const [s, t] = c.segment;
  const drawn = link.segments?.find(([i, j]) => (i === s && j === t) || (i === t && j === s));
  const [a, b] = drawn ? drawn.map((i) => points[i]) : [];
  if (!p || !a || !b) return null;
  const h1 = a.outHandle ?? a;
  const h2 = b.inHandle ?? b;
  const near = nearestOnCubic(p.x, p.y, a.x, a.y, h1.x, h1.y, h2.x, h2.y, b.x, b.y);
  return { from: c.anchor, to: { x: near.x, y: near.y } };
}

/** What names anchor `i` of `link`'s points apart from any other link's numbering: its node, and its own index there. */
function anchorKeyOf(link: BrokenConstraintLink): (i: number) => string {
  return (i) => {
    let base = 0;
    for (const [k, count] of (link.anchorCounts ?? []).entries()) {
      if (i < base + count) return `${link.nodes[k]}#${i - base}`;
      base += count;
    }
    return `${link.id}#${i}`;
  };
}

/**
 * Screen-space draw commands for `links`, each drawn in `style.conflictStroke`:
 * its constraint's mark, and a dashed line from the anchor it holds to where
 * it wants it. A link with no points draws nothing. Links marking one anchor
 * or segment each take a place of their own, among them and among those
 * already in `occupancy`; give one store to every call of one draw.
 */
export function constraintLinkMarks(
  links: readonly BrokenConstraintLink[],
  toScreen: (p: Point) => Point,
  style: ConstraintGlyphStyle,
  occupancy: MarkOccupancy = createMarkOccupancy(),
): DrawCommand[] {
  const conflict = new Set([0]);
  return links.flatMap((link) => {
    if (!link.points) return [];
    const screen = pointsOnScreen(link.points, toScreen);
    const segment = (a: number, b: number) =>
      link.segments?.find((s) => s[0] === a && s[1] === b) ?? link.segments?.find((s) => s[0] === b && s[1] === a) ?? null;
    const out = constraintGlyphs(screen, [link.constraint], conflict, style, null, { segment }, { occupancy, keyOf: anchorKeyOf(link) });
    // Where the link wants its anchor is a world-space question: a stretched view would move a nearest point.
    const want = wanted(link, link.points);
    if (want) {
      const from = screen[want.from];
      const to = toScreen(want.to);
      const path = new PathBuilder().moveTo(from.x, from.y).lineTo(to.x, to.y).build();
      out.push({ kind: 'path', path, stroke: { paint: { kind: 'solid', color: style.conflictStroke }, width: 1.5, dash: DASH } });
    }
    return out;
  });
}

const toScreenIn = (view: View) => (p: Point): Point => viewWorldToScreen(view, p);

/** What one canvas's `attach` gave the marks: its scene, and the broken links read from it, cached. */
interface CanvasLinks {
  scene: AnyScene;
  broken(): BrokenConstraintLink[];
}

/** The broken links of `scene`, read again only once it, its overrides, its scrolling, or the extensions change. */
function brokenLinksOf(scene: AnyScene, deps: ContributionDepReader): CanvasLinks {
  let cache: { key: string; links: BrokenConstraintLink[]; extensions: ReturnType<typeof extensions> } | null = null;
  const extensions = () => deps.get('editAnchors')?.extensions;
  return {
    scene,
    broken: () => {
      // Links are read through the shown frames, which overrides and scrolled containers move without a new version.
      const key = `${scene.getVersion()}:${scene.overrides.getGeneration()}:${scene.scroll?.getGeneration() ?? 0}`;
      const active = extensions();
      if (cache?.key !== key || cache.extensions !== active) cache = { key, extensions: active, links: brokenConstraintLinks(scene, active) };
      return cache.links;
    },
  };
}

/** The layer drawing the broken links of each canvas it is attached to, `canvases` keyed by `canvasKey`, in every
 *  view through that view's camera. */
function linkMarksLayer(canvases: ReadonlyMap<object, CanvasLinks>, style: Partial<ConstraintGlyphStyle>): RenderLayer<unknown> {
  return {
    id: CONSTRAINT_LINK_MARKS_ID,
    label: 'Broken constraint links',
    space: 'screen',
    draw: (data, view) => {
      const key = canvasKeyFrom(data);
      const canvas = key && canvases.get(key);
      if (!canvas) return [];
      const { scene } = canvas;
      const painted = sceneLayerPaintedFrom(data, scene.layers);
      const colors = laidOver<ConstraintGlyphStyle>({
        stroke: chromeColorFrom(data, PATH_TOOL_COLORS.constraint),
        conflictStroke: chromeColorFrom(data, PATH_TOOL_COLORS.constraintConflict),
      }, style);
      // One store for the pass, so links marking one anchor or segment each take a place of their own.
      const occupancy = createMarkOccupancy();
      return canvas.broken().flatMap((link) => {
        // A view that does not paint a node's layer shows no mark for its link.
        if (!link.nodes.every((n) => { const layer = scene.get(n as NodeId)?.layer; return layer === undefined || painted(layer); })) return [];
        const node = scene.get(link.referenceNode as NodeId);
        const parallax = node && scene.layers.find((layer) => layer.id === node.layer)?.parallax;
        const plane = parallax && planeMap(view, parallax);
        const screen = plane ? (p: Point) => viewWorldToScreen(view, fromPlane(plane, p)) : toScreenIn(view);
        return constraintLinkMarks([link], screen, colors, occupancy);
      });
    },
  };
}

/**
 * The overlay that draws every broken link of the canvas's scene, in the
 * canvas and in each of its views through that view's camera, as one entry:
 * install it with `<SceneCanvas ambient>` or a preset's `contributions`.
 * `pathTools.constraints` carries it. One entry installed in several canvases
 * draws each its own scene's links. A color `style` leaves out is the theme's.
 */
export function createConstraintLinkMarks(style: Partial<ConstraintGlyphStyle> = {}): SurfaceContribution {
  const canvases = new Map<object, CanvasLinks>();
  return {
    id: CONSTRAINT_LINK_MARKS_ID,
    eligibility: { always: true },
    overlay: linkMarksLayer(canvases, style),
    attach: (api: CanvasExtensionApi, deps: ContributionDepReader) => {
      const scene = deps.get('scene') as AnyScene | undefined;
      if (!scene) return () => {};
      const key = api.canvasKey;
      canvases.set(key, brokenLinksOf(scene, deps));
      api.requestRedraw();
      return () => { canvases.delete(key); };
    },
  };
}
