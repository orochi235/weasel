/**
 * Golden round-trip tests: for each fixture, assert that
 * `parseSvg(serializeSvg(parseSvg(svg).nodes)).nodes` deep-equals
 * `parseSvg(svg).nodes`. The intermediate SVG bytes don't have to match
 * the input — only the parsed shape must round-trip.
 *
 * Every field a node carries is compared, with geometry in world coordinates.
 * A number within half a thousandth of the first parse's counts as equal to
 * it, so that the trimNumber serializer (6 decimals) plus the arc→cubic
 * conversion (transcendental math) don't trip equality, while one farther
 * apart still compares unequal.
 */

import { parseSvg, serializeSvg, type SvgNode } from '../index';
import { worldCoords } from '@weasel-js/geom';
import type { Path } from '@weasel-js/core';

export interface NormalizedPath {
  kind: 'path';
  /**
   * RectPath and the equivalent 4-line PolygonPath collapse to the same
   * `polygon` shape during normalization — the data model treats them
   * interchangeably and the SVG serializer always lowers rects to
   * `<path d="M h v h Z">`, which parses back as a polygon.
   */
  commands: number[];
  coords: number[];
  fillRule: string;
  fill: unknown;
  stroke?: unknown;
  opacity?: number;
  [field: string]: unknown;
}

export interface NormalizedGroup {
  kind: 'group';
  children: NormalizedNode[];
  transform?: number[];
  clip?: { commands: number[]; coords: number[] };
  opacity?: number;
  [field: string]: unknown;
}

export interface NormalizedText {
  kind: 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  runs?: unknown;
  style?: unknown;
  opacity?: number;
  [field: string]: unknown;
}

export interface NormalizedImage {
  kind: 'image';
  href: string;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity?: number;
  rotation?: number;
  [field: string]: unknown;
}

export type NormalizedNode = NormalizedPath | NormalizedGroup | NormalizedText | NormalizedImage;

export function round(n: number): number {
  // `+ 0` turns -0 into 0, which `toEqual` would otherwise tell apart.
  return Math.round(n * 1000) / 1000 + 0;
}

/** How far apart two numbers may be and still read as one: half the step `round` keeps. */
const TOLERANCE = 5e-4;

/** `v` with every number through `num` and every typed array made a plain one. */
function mapDeep(v: unknown, num: (n: number) => number): unknown {
  if (typeof v === 'number') return num(v);
  if (ArrayBuffer.isView(v)) return Array.from(v as unknown as ArrayLike<number>, num);
  if (Array.isArray(v)) return v.map((x) => mapDeep(x, num));
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, mapDeep(x, num)]));
  }
  return v;
}

/** `b` with each number within {@link TOLERANCE} of the one at the same place in `a` replaced by it. */
function snapped(a: unknown, b: unknown): unknown {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= TOLERANCE ? a : b;
  if (Array.isArray(a) && Array.isArray(b)) return b.map((x, i) => snapped(a[i], x));
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    return Object.fromEntries(Object.entries(b).map(([k, x]) => [k, snapped((a as Record<string, unknown>)[k], x)]));
  }
  return b;
}

/** The fields of an outline its commands and coordinates do not stand for. */
const OUTLINE_FIELDS = new Set(['kind', 'commands', 'coords', 'origin', 'fillRule', 'x', 'y', 'width', 'height']);

/** A bare outline in world coordinates, a polygon's `coords` measured from its `origin`, beside every other field
 *  the path carries (`openFill`, corners), which change what it paints. */
function normalizeOutline(path: Path): { commands: number[]; coords: number[]; fillRule: string } {
  const rest = Object.fromEntries(Object.entries(path).filter(([k]) => !OUTLINE_FIELDS.has(k)));
  if (path.kind === 'rect') {
    // M h v h Z lowering — matches what the serializer emits for rects.
    return {
      ...rest,
      commands: [0, 1, 1, 1, 4], // PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z
      coords: [
        path.x, path.y,
        path.x + path.width, path.y,
        path.x + path.width, path.y + path.height,
        path.x, path.y + path.height,
      ],
      fillRule: 'nonzero',
    };
  }
  return { ...rest, commands: Array.from(path.commands as Uint8Array), coords: Array.from(worldCoords(path)), fillRule: path.fillRule };
}

/** Every field the node carries, its geometry in world coordinates, its numbers unrounded. */
function normalizeRaw(node: SvgNode): NormalizedNode {
  if (node.kind === 'group') {
    const { children, clip, ...rest } = node;
    return {
      ...(mapDeep(rest, (n) => n) as Omit<NormalizedGroup, 'children'>),
      children: children.map(normalizeRaw),
      ...(clip ? { clip: mapDeep(normalizeOutline(clip), (n) => n) } : {}),
    } as NormalizedGroup;
  }
  if (node.kind === 'path') {
    const { path, ...rest } = node;
    return mapDeep({ ...rest, ...normalizeOutline(path) }, (n) => n) as NormalizedPath;
  }
  return mapDeep(node, (n) => n) as NormalizedNode;
}

/** Every field the node carries, its geometry in world coordinates and its numbers rounded. */
export function normalizeAll(nodes: SvgNode[]): NormalizedNode[] {
  return mapDeep(nodes.map(normalizeRaw), round) as NormalizedNode[];
}

/**
 * Both lists with every field and their geometry in world coordinates, as {@link normalizeAll} gives, and each
 * number of `b` within {@link TOLERANCE} of `a`'s replaced by `a`'s. Neither side is rounded: rounding after the
 * snap could only make two numbers farther apart than the tolerance read as one.
 */
export function normalizePair(a: SvgNode[], b: SvgNode[]): { a: NormalizedNode[]; b: NormalizedNode[] } {
  const rawA = a.map(normalizeRaw);
  const rawB = snapped(rawA, b.map(normalizeRaw));
  return { a: rawA as NormalizedNode[], b: rawB as NormalizedNode[] };
}

export function roundTrip(svg: string): { a: NormalizedNode[]; b: NormalizedNode[]; warnings: string[] } {
  const first = parseSvg(svg);
  const out = serializeSvg(first.nodes);
  const second = parseSvg(out);
  return { ...normalizePair(first.nodes, second.nodes), warnings: [...first.warnings, ...second.warnings] };
}
