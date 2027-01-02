/**
 * What the SVG writer does with every field of what it writes: a node of each kind, its text's style and runs, its
 * strokes, and its paints. `coverage.test.ts` holds it to this.
 */
import type { Coverage, CoverageByKind } from '@weasel-js/registry';
import type { GroupNode, RectPose, SceneNode } from '@weasel-js/core';
import type { GradientPaint, GradStop, ImagePatternPaint, Stroke } from '@weasel-js/paint';
import type { StyledRun, TextStyle } from '@weasel-js/text';
import type { SvgKitLeafData } from '../export/kitLeaf';
import { NODE_LOSSES } from '../meta/sceneMetaFields';
import type { SvgNode, SvgPaint, SvgStroke } from '../types';

const ANIMATED = { inert: 'names what an imported animation moves, which its clip holds' } as const;
const UNBAKED = { inert: 'the pose an imported animation moves, where the node holds the one it starts at' } as const;
const COPY = { inert: 'names the node a copy repeats, which only an animation or a `decorate` reads' } as const;

export const NODE_COVERAGE: CoverageByKind<SvgNode> = {
  path: {
    path: 'kept', fill: 'kept', stroke: 'kept', inherits: 'kept', opacity: 'kept', rotation: 'kept', frame: 'kept', hidden: 'kept', id: 'kept', copyOf: COPY, meta: 'kept',
    unbaked: { inert: 'the shape an imported animation moves, where `path` holds the one it starts at' }, animatedFrom: ANIMATED,
  },
  group: {
    children: 'kept', transform: 'kept', boxFrame: 'kept', clip: 'kept', opacity: 'kept', fill: 'kept', stroke: 'kept', inherits: 'kept', hidden: 'kept', boolean: 'kept',
    textFrame: 'kept', groupBox: 'kept', id: 'kept', copyOf: COPY, meta: 'kept', animatedFrom: ANIMATED, standsFor: ANIMATED, shownBy: ANIMATED,
  },
  text: {
    x: 'kept', y: 'kept', width: 'kept', height: 'kept', text: 'kept', runs: 'kept', style: 'kept', verticalAlign: 'kept', fit: 'warned', fill: 'kept',
    stroke: 'kept', held: 'kept', inherits: 'kept', opacity: 'kept', rotation: 'kept', transform: 'kept', unbaked: UNBAKED, hidden: 'kept', id: 'kept', copyOf: COPY, meta: 'kept', animatedFrom: ANIMATED,
    runsAnimatedFrom: ANIMATED,
  },
  image: {
    href: 'kept', x: 'kept', y: 'kept', width: 'kept', height: 'kept', source: 'kept', flipX: 'kept', flipY: 'kept', sampling: 'kept', opacity: 'kept', rotation: 'kept',
    transform: 'kept', unbaked: UNBAKED, hidden: 'kept', id: 'kept', copyOf: COPY, meta: 'kept', animatedFrom: ANIMATED,
  },
};

const UNPAINTED = { inert: 'the painter that draws this kind of node reads none of it' } as const;
const NO_TEXT = {
  text: UNPAINTED, style: UNPAINTED, runs: UNPAINTED, verticalAlign: UNPAINTED, fit: UNPAINTED, padding: UNPAINTED, overflow: UNPAINTED, edge: UNPAINTED, shadow: UNPAINTED,
} as const;
const NO_SHAPE = { path: UNPAINTED, shape: UNPAINTED, sides: UNPAINTED, points: UNPAINTED, generator: UNPAINTED } as const;

const OWN_FIELDS = {
  id: 'kept', pose: 'kept', data: 'kept', parent: 'kept', children: 'kept', pickable: 'kept', hidden: 'kept', locked: 'kept', clip: 'kept', consumesChildren: 'kept',
  units: 'kept', lod: 'kept',
  // Kept by the key the scene registers it under, and reported where it has none.
  layout: 'kept',
  // Each is reported as `NODE_LOSSES` says, but by a page, a path effect, a boolean group or a group hugging its children, which reopen as that.
  layer: 'warned', dependsOn: 'warned', derivePath: 'warned', derivePose: 'warned', copiesFromPose: 'warned',
  page: { inert: 'makes a node a page, which `PAGE_COVERAGE` holds' }, pageRun: { inert: 'makes a node the page run, which `PAGE_COVERAGE` holds' },
} as const;

/** A scene node's own fields, as `exportDocumentSvg` writes them and `addSvgDrafts` reads them. Its `data` is `LEAF_COVERAGE`'s. */
export const SCENE_NODE_COVERAGE: CoverageByKind<SceneNode<unknown, string, RectPose>> = {
  mark: { ...OWN_FIELDS, clipFromPose: 'warned' },
  group: { ...OWN_FIELDS, clipFromPose: 'kept', derivePath: { inert: 'a group draws no path of its own' } },
};

const OF_PAGE = { lost: NODE_LOSSES.page } as const;
/** What a page node and the page run hold that makes them pages, and what else either can. */
export const PAGE_COVERAGE: Coverage<Pick<GroupNode<unknown, string, RectPose>, 'locked' | 'hidden' | 'units' | 'lod' | 'layout' | 'page' | 'pageRun'>> = {
  page: 'kept', pageRun: 'kept', units: OF_PAGE, lod: OF_PAGE, layout: OF_PAGE, locked: { ...OF_PAGE, unless: (v) => !v }, hidden: 'warned',
};

/** A scene node's data by what draws it, as `documentSvgNodes` writes it. */
export const LEAF_COVERAGE: Readonly<Record<'shape' | 'text' | 'image' | 'group', Coverage<SvgKitLeafData>>> = {
  shape: {
    ...NO_TEXT, background: UNPAINTED, border: UNPAINTED, image: UNPAINTED,
    // Data holding a text is drawn as one, whatever else it holds.
    text: 'kept', path: 'kept', shape: 'kept', sides: 'kept', points: 'kept', fill: 'kept', stroke: 'kept', generator: 'kept', minSize: 'kept', label: 'kept',
  },
  text: {
    ...NO_SHAPE, border: UNPAINTED, image: UNPAINTED,
    text: 'kept', style: 'kept', runs: 'kept', verticalAlign: 'kept', fit: 'warned', padding: 'kept', overflow: 'kept', edge: 'kept', shadow: 'kept', background: 'kept',
    fill: 'kept', stroke: 'kept', minSize: 'kept', label: 'kept',
  },
  image: {
    ...NO_TEXT, ...NO_SHAPE, background: UNPAINTED, border: UNPAINTED, fill: UNPAINTED, stroke: UNPAINTED, image: 'kept', minSize: 'kept', label: 'kept',
    // Data holding any of these is drawn as that, and not as its image.
    path: 'kept', shape: 'kept', text: 'kept',
  },
  group: {
    ...NO_TEXT, ...NO_SHAPE, image: UNPAINTED, fill: 'kept', stroke: 'kept', background: 'kept', border: 'kept', minSize: 'kept', label: 'kept',
  },
};

const EDITING = { lost: 'the colors of a text\'s caret and selection are not written; they show only while it is edited' } as const;

export const TEXT_STYLE_COVERAGE: Coverage<TextStyle> = {
  fontSize: 'kept', fontFamily: 'kept', fontWeight: 'kept', fontStyle: 'kept', align: 'kept', direction: 'kept', lineHeight: 'kept', tabSize: 'kept',
  wrap: 'kept', letterSpacing: 'kept', underline: 'kept', strikethrough: 'kept', overline: 'kept', textTransform: 'kept', fontVariantCaps: 'kept',
  script: 'kept', lang: 'kept', caretColor: EDITING, selectionBackground: EDITING, selectionColor: EDITING,
};

export const RUN_COVERAGE: Coverage<StyledRun> = {
  text: 'kept', bold: 'kept', fontWeight: 'kept', italic: 'kept', fontFamily: 'kept', fontSize: 'kept', fill: 'kept', stroke: 'kept', letterSpacing: 'kept',
  underline: 'kept', strikethrough: 'kept', overline: 'kept', script: 'kept', baselineShift: 'kept', fontScale: 'kept', textTransform: 'kept',
  fontVariantCaps: 'kept', rotate: 'kept', lang: 'kept',
};

/** What is said of a stroke's vertex colors, which no SVG stroke has. */
export const VERTEX_COLORS = 'per-anchor vertex colors are not written; the path takes its fill and stroke paint';

/** The stroke of a text or a run of one, as `coreStrokeAttrs` writes it. */
export const TEXT_STROKE_COVERAGE: Coverage<Stroke> = {
  paint: 'kept', width: 'kept', dash: 'kept', dashOffset: 'kept', trim: 'kept', markerStart: 'kept', markerMid: 'kept', markerEnd: 'kept', cap: 'kept',
  join: 'kept', miterLimit: 'kept', align: 'kept', vertexWidths: 'kept', varyingWidthJoinThreshold: 'kept', nib: 'kept',
  vertexColors: { lost: VERTEX_COLORS, unless: (v) => v.length === 0 },
};

/** A path's stroke, as `strokeAttrsFor` writes it and `strokeOutlineSvg` one that SVG cannot draw. */
export const PATH_STROKE_COVERAGE: Coverage<SvgStroke> = {
  paint: 'kept', width: 'kept', opacity: 'kept', cap: 'kept', join: 'kept', dash: 'kept', dashOffset: 'kept', miterLimit: 'kept', align: 'kept',
  markerStart: 'kept', markerMid: 'kept', markerEnd: 'kept', vertexWidths: 'kept', nib: 'kept', varyingWidthJoinThreshold: 'kept', trim: 'kept',
};

const UNHELD = 'a group\'s stroke is written without its per-vertex widths, nib, or trim; what takes the stroke from it states its own';

/** A group's stroke, which only the elements under it draw. */
export const GROUP_STROKE_COVERAGE: Coverage<SvgStroke> = {
  ...PATH_STROKE_COVERAGE,
  align: 'warned',
  vertexWidths: { lost: UNHELD, unless: (v) => v.length === 0 }, nib: { lost: UNHELD }, trim: { lost: UNHELD },
  varyingWidthJoinThreshold: { inert: 'bounds the taper of per-vertex widths, reported' },
};

export const PAINT_COVERAGE: CoverageByKind<SvgPaint> = {
  none: {}, solid: { color: 'kept', opacity: 'kept' }, gradient: { paint: 'kept', held: 'kept' },
};

/** A gradient's stop, as `gradientStops` writes it. */
export const GRADIENT_STOP_COVERAGE: Coverage<GradStop> = { offset: 'kept', color: 'kept', ease: 'kept' };

const RAMP = { stops: 'kept', units: 'kept', interpolate: 'kept', hue: 'kept', opacity: 'kept' } as const;
/** The paint servers whose fields are written one by one: a built-in tile is written whole, as its own record. */
export const PAINT_SERVER_COVERAGE: CoverageByKind<GradientPaint | ImagePatternPaint> = {
  'linear-gradient': { ...RAMP, from: 'kept', to: 'kept' },
  'radial-gradient': { ...RAMP, center: 'kept', radius: 'kept', transform: 'kept' },
  'conic-gradient': { ...RAMP, center: 'kept', angle: 'kept', transform: 'kept' },
  'image': { src: 'kept', width: 'kept', height: 'kept', units: 'warned', origin: 'kept', transform: 'kept', opacity: 'kept' },
};
