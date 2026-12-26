/**
 * A node's own fields in the scene vocabulary: its name (`label`) and lock (`locked="true"`), the generator a
 * polygon or star is drawn from (`generator`, as JSON), the smallest size a resize leaves it (`min-size`, width and
 * height), and what SVG has no word for in a text frame: its `edge` (width and shade) and `shadow` (x, y, blur, and
 * alpha), each a list of numbers. A text frame's paper, padding, and clip are SVG, and need none of this.
 */
import { isShapeGenerator, type MinSize, type ShapeGenerator } from '@weasel-js/core';
import type { TextEdge, TextShadow } from '@weasel-js/text-tools';
import type { SceneMetaAttrs } from './sceneMeta';

/** A node's name and lock, as the scene holds them. */
export interface SceneNodeMarks {
  label?: string;
  locked?: boolean;
}

/** The attributes naming and locking a node. */
export function nodeMarksAttrs(node: SceneNodeMarks): Record<string, string> {
  return {
    ...(typeof node.label === 'string' ? { label: node.label } : {}),
    ...(node.locked === true ? { locked: 'true' } : {}),
  };
}

/** The name and lock `attrs` carry. */
export function nodeMarksOf(attrs: SceneMetaAttrs | undefined): { label?: string; locked?: true } {
  return {
    ...(attrs?.label === undefined ? {} : { label: attrs.label }),
    ...(attrs?.locked === 'true' ? { locked: true as const } : {}),
  };
}

/** The attribute carrying a polygon's or star's generator; none for anything else. */
export function generatorAttrs(generator: unknown): Record<string, string> {
  return isShapeGenerator(generator) ? { generator: JSON.stringify(generator) } : {};
}

/** The generator `attrs` carry, or `undefined` where they carry none or one that cannot be read. */
export function generatorOf(attrs: SceneMetaAttrs | undefined): ShapeGenerator | undefined {
  if (attrs?.generator === undefined) return undefined;
  try {
    const g: unknown = JSON.parse(attrs.generator);
    return isShapeGenerator(g) ? g : undefined;
  } catch {
    return undefined;
  }
}

/** The text frame fields SVG cannot hold. */
export interface SceneFrameFields {
  edge?: TextEdge;
  shadow?: TextShadow;
}

/** The attribute carrying the smallest size a resize leaves a node. */
export const minSizeAttrs = (min: MinSize | undefined): Record<string, string> => (min ? { 'min-size': `${min.width} ${min.height}` } : {});

/** The smallest size `attrs` carry; a malformed one is left out. */
export function minSizeOf(attrs: SceneMetaAttrs | undefined): { minSize?: MinSize } {
  const min = numbers(attrs?.['min-size'], 2);
  return min ? { minSize: { width: min[0]!, height: min[1]! } } : {};
}

/** The attributes carrying a text frame's edge and shadow. */
export function frameAttrs(data: SceneFrameFields): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (data.edge) attrs.edge = `${data.edge.width} ${data.edge.shade}`;
  if (data.shadow) attrs.shadow = `${data.shadow.x} ${data.shadow.y} ${data.shadow.blur} ${data.shadow.alpha}`;
  return attrs;
}

const numbers = (raw: string | undefined, count: number): number[] | null => {
  const parts = raw?.trim().split(/\s+/).map(Number);
  return parts && parts.length === count && parts.every(Number.isFinite) ? parts : null;
};

/** The edge and shadow `attrs` carry; a malformed one is left out. */
export function frameOf(attrs: SceneMetaAttrs | undefined): SceneFrameFields {
  const edge = numbers(attrs?.edge, 2);
  const shadow = numbers(attrs?.shadow, 4);
  return {
    ...(edge ? { edge: { width: edge[0]!, shade: edge[1]! } } : {}),
    ...(shadow ? { shadow: { x: shadow[0]!, y: shadow[1]!, blur: shadow[2]!, alpha: shadow[3]! } } : {}),
  };
}
