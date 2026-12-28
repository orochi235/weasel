/**
 * Map between SVG `<pattern>` elements and weasel's pattern paints.
 *
 * The tile's shapes are written for any SVG consumer to render, and the spec
 * itself goes on a `data-weasel-tile` attribute, which weasel reads back
 * rather than reverse-engineering it from geometry. An `image` paint is a
 * pattern holding one `<image>` that fills the tile, the form other editors
 * write a bitmap pattern in too, and is read back from that structure. A
 * `texture` paint has no vector form and exports as nothing, with a warning.
 */

import { escapeAttr, getOwn, setOwn } from '@weasel-js/registry';
import { tileGeometry } from '@weasel-js/core/patterns-builtin';
import { tileShapeXml } from '@weasel-js/paint-kinds';
import { TILE_SPEC_FIELDS } from '@weasel-js/paint';
import {
  isImagePatternPaint, isTileKind, isTilePaint, tileSpecOf,
  type ImagePatternPaint, type Paint, type PatternPaint, type PatternPlacement,
  type TilePaint, type TilePatternSpec,
} from '@weasel-js/core';
import { collectElementsByTag, type ElementTable } from './elements';
import { resolveLengthIn } from '../properties/lengths';
import { firstInChain, inheritedAttr } from '../paint/gradientChain';
import { rereadPerViewport, type GradientTable } from '../paint/readGradients';
import { imageHref } from '../read/readImage';
import { exportedHref } from '../paint/bitmapHref';
import { applyMatrix, formatMatrix, isIdentity, parseTransform, trimNumber } from '../geometry/transform';
import { tagOf } from '../read/svgTag';
import { parseViewBoxAttr } from '../read/viewBox';
import { visibilityHides } from '../cascade/cascade';
import { geometryAttribute, transformOf } from '../cssAnimation/cssGeometry';
import { noteDropped } from '../cascade/dropped';
import { isPassedOver } from '../read/hiddenElement';
import { IGNORED_TAGS } from '../read/lowerLeaf';
import { ownOf } from '../cascade/own';
import { styleAt } from '../cascade/styleAt';

export function patternXml(id: string, paint: PatternPaint, onWarn?: (m: string) => void): string {
  // An SVG pattern sized in user space cannot anchor to the box of each shape it fills.
  if (paint.units === 'bounds') {
    onWarn?.("pattern fill with units 'bounds' is written anchored at the user-space origin;"
      + ' resolve it against its node first (paintToLocalUnits)');
  }
  if (isImagePatternPaint(paint)) return imagePatternXml(id, paint, onWarn);
  if (!isTilePaint(paint)) {
    onWarn?.('texture fill carries a TextureHandle, which has no vector form — omitted from <defs>');
    return '';
  }
  const spec = tileSpecOf(paint);
  const geometry = tileGeometry(spec);
  if (!(geometry.size >= 1 && geometry.size < Infinity)) {
    onWarn?.(`${spec.kind} fill's tile size holds no whole pixel or is not finite — omitted from <defs>`);
    return '';
  }
  const body = geometry.shapes.map(tileShapeXml).join('');
  const attrs = [
    ...patternBoxAttrs(id, geometry.size, geometry.size, paint),
    `data-weasel-tile="${escapeAttr(JSON.stringify(spec))}"`,
  ];
  return `<pattern ${attrs.join(' ')}>${body}</pattern>`;
}

function imagePatternXml(id: string, paint: ImagePatternPaint, onWarn?: (m: string) => void): string {
  const { width, height } = paint;
  if (!(width! > 0) || !(height! > 0)) {
    // SVG sizes a tile on the pattern itself; it cannot fall back to the
    // picture's own size the way the renderer does.
    onWarn?.('image fill names no tile width and height, which an SVG pattern needs — omitted from <defs>');
    return '';
  }
  const w = trimNumber(width!);
  const h = trimNumber(height!);
  const body = `<image href="${escapeAttr(exportedHref(paint.src, onWarn ?? (() => {})))}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
  return `<pattern ${patternBoxAttrs(id, width!, height!, paint).join(' ')}>${body}</pattern>`;
}

/** The attributes placing a tile of `width` × `height` where `paint` puts it. */
function patternBoxAttrs(id: string, width: number, height: number, paint: PatternPlacement): string[] {
  const origin = paint.origin ?? { x: 0, y: 0 };
  const attrs = [
    `id="${id}"`,
    'patternUnits="userSpaceOnUse"',
    `width="${trimNumber(width)}"`,
    `height="${trimNumber(height)}"`,
  ];
  // The origin goes in the transform, which moves the tile and its artwork; `x` and `y` move the tile's box alone.
  const [a, b, c, d] = paint.transform ?? [1, 0, 0, 1];
  const placement = formatMatrix([a, b, c, d, origin.x, origin.y]);
  if (placement) attrs.push(`patternTransform="${placement}"`);
  return attrs;
}

/** Read every `<pattern>` in the document back into pattern paints, in `table` by id: one with a percentage taken of the
 *  root's viewport, and read again for each viewport nested in it. */
export function collectPatterns(svg: Element, table: GradientTable, onWarn?: (m: string) => void): void {
  const elements = collectElementsByTag(svg, PATTERN_TAGS);
  for (const [id, el] of elements) {
    const pattern: PatternDef = { el, elements, source: firstInChain(el, elements, (e) => e, statesContent) };
    const paint = readPattern(pattern, svg, onWarn);
    if (paint) table.set(id, paint);
    if (hasPercentage(pattern)) rereadPerViewport(table, id, (viewport) => readPattern(pattern, viewport));
  }
}

const PATTERN_TAGS = new Set(['pattern']);

/** A `<pattern>`, the document's patterns its `href` is followed through, and the one of them whose content it takes. */
interface PatternDef {
  readonly el: Element;
  readonly elements: ElementTable;
  readonly source: Element;
}

/** What `el` holds of its own to draw, before any condition on it is asked. */
const contentOf = (el: Element): Element[] =>
  Array.from(el.children).filter((c) => c.namespaceURI === el.namespaceURI && !IGNORED_TAGS.has(tagOf(c)));

const statesContent = (el: Element): boolean => el.hasAttribute('data-weasel-tile') || contentOf(el).length > 0;

const SIDES = ['x', 'y', 'width', 'height'] as const;
type Side = (typeof SIDES)[number];
type ReadSide = (name: Side, fallback: number) => number;

const axisOf = (name: Side): 'x' | 'y' => (name === 'x' || name === 'width' ? 'x' : 'y');

const hasPercentage = ({ el, elements, source }: PatternDef): boolean =>
  SIDES.some((name) => inheritedAttr(el, elements, name)?.includes('%')
    || contentOf(source).some((c) => geometryAttribute(c, name)?.includes('%')));

/** `def` as a paint in the user space of content in the viewport `viewport` establishes; null where none draws the same. */
function readPattern(def: PatternDef, viewport: Element, onWarn?: (m: string) => void): Paint | null {
  const { el, elements, source } = def;
  const side: ReadSide = (name, fallback) =>
    resolveLengthIn(inheritedAttr(el, elements, name), el, viewport, name, axisOf(name), fallback, onWarn ?? (() => {}));
  const raw = source.getAttribute('data-weasel-tile');
  const image = raw ? null : readImagePattern(def, side, viewport, onWarn);
  if (image) return image;
  if (!raw) {
    // A hand-authored or exported pattern holds arbitrary
    // geometry no `TilePatternSpec` can express.
    onWarn?.(`<pattern id="${el.getAttribute('id')}"> has no data-weasel-tile — unsupported pattern, dropped`);
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    onWarn?.(`<pattern id="${el.getAttribute('id')}"> has malformed data-weasel-tile — dropped`);
    return null;
  }
  const spec = tileSpecIn(parsed);
  if (!spec) {
    onWarn?.(`<pattern id="${el.getAttribute('id')}"> data-weasel-tile is not a tile spec — dropped`);
    return null;
  }
  return { ...spec, ...readPlacement(def, side, onWarn) } satisfies TilePaint;
}

/** `value` as a tile spec holding only its kind's own fields; `null` when a field it holds is not of its type. */
function tileSpecIn(value: unknown): TilePatternSpec | null {
  if (typeof value !== 'object' || value === null) return null;
  const source = value as Record<string, unknown>;
  const kind = source.kind;
  if (typeof kind !== 'string' || !isTileKind(kind) || typeof source.color !== 'string') return null;
  const spec: Record<string, unknown> = { kind, color: source.color };
  for (const [field, type] of Object.entries(TILE_SPEC_FIELDS[kind])) {
    const v = getOwn(source, field);
    if (v === undefined) continue;
    if (typeof v !== type || (type === 'number' && !Number.isFinite(v))) return null;
    setOwn(spec, field, v);
  }
  return spec as TilePatternSpec;
}

/**
 * A pattern whose only content is one `<image>` filling its tile, as an
 * `image` paint; `null` for any other pattern. Only a tile sized in user
 * space qualifies: a pattern sized as fractions of the shape it fills, or
 * one whose picture is offset, scaled, or transformed within the tile, has
 * no `image` paint that draws the same. Any `preserveAspectRatio` is taken as
 * `none`, so one that is not, the default included, is warned about.
 */
function readImagePattern(
  def: PatternDef, side: ReadSide, viewport: Element, onWarn?: (m: string) => void,
): ImagePatternPaint | null {
  const { el, elements } = def;
  const children = contentOf(def.source).filter((c) => !isPassedOver(c));
  const img = children[0];
  if (children.length !== 1 || tagOf(img) !== 'image') return null;
  if (inheritedAttr(el, elements, 'patternUnits') !== 'userSpaceOnUse') return null;
  if (inheritedAttr(el, elements, 'patternContentUnits') === 'objectBoundingBox') return null;
  if (parseViewBoxAttr(inheritedAttr(el, elements, 'viewBox'))) return null;
  const src = imageHref(img);
  const width = side('width', NaN);
  const height = side('height', NaN);
  if (!src || !(width > 0) || !(height > 0)) return null;
  // The picture sits in the pattern's user space, which the tile's own `x` and `y` do not move. A side it leaves `auto`
  // is the bitmap's own, which this reader does not decode, so it is not known to fill the tile.
  const fills = (name: Side, fallback: number, tile: number): boolean =>
    near(resolveLengthIn(geometryAttribute(img, name), img, viewport, name, axisOf(name), fallback, onWarn ?? (() => {})), tile);
  if (!fills('x', 0, side('x', 0)) || !fills('y', 0, side('y', 0)) || !fills('width', NaN, width) || !fills('height', NaN, height)) {
    return null;
  }
  if (!isIdentity(transformOf(img, onWarn))) return null;
  // Absent, it is `xMidYMid meet`, which fits rather than stretches a picture of another shape.
  if (img.getAttribute('preserveAspectRatio')?.trim() !== 'none') {
    onWarn?.(`<pattern id="${el.getAttribute('id')}"> <image> preserveAspectRatio is not modeled; the tile is filled stretched`);
  }
  noteDropped(img, 'patternImage');
  const opacity = pictureOpacity(img);
  return { kind: 'image', src, width, height, ...readPlacement(def, side, onWarn), ...(opacity !== 1 ? { opacity } : {}) };
}

/** How opaque a pattern's one picture draws: its `opacity`, or 0 where it is not displayed or is hidden. */
function pictureOpacity(img: Element): number {
  if (ownOf(img, 'patternImage', 'display') === 'none') return 0;
  if (visibilityHides(styleAt(img))) return 0;
  return ownOf(img, 'patternImage', 'opacity') ?? 1;
}

/** Whether two lengths read from different units name the same extent. */
const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

/** A pattern element's `x` / `y` and `patternTransform`, as a paint's
 *  `origin` and `transform`, each present only when it moves the tile, in the
 *  user space of the element it fills. */
function readPlacement({ el, elements }: PatternDef, side: ReadSide, onWarn?: (m: string) => void): PatternPlacement {
  const m = parseTransform(inheritedAttr(el, elements, 'patternTransform'), onWarn);
  const origin = applyMatrix(m, side('x', 0), side('y', 0));
  const placement: PatternPlacement = { units: 'world' };
  if (origin.x !== 0 || origin.y !== 0) placement.origin = origin;
  if (!isIdentity([m[0], m[1], m[2], m[3], 0, 0])) placement.transform = [m[0], m[1], m[2], m[3]];
  return placement;
}
