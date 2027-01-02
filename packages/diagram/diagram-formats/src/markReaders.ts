/** A shape's marks read back from the scene nodes `diagramScene` draws them as, `<id>/mark:<i>`. */
import { themeFont, type DataMark, type DiagramTheme, type PortAnchor, type RowTextStyle } from '@weasel-js/diagram';
import type { ReadNode, ReadScene } from './sceneNodes';

type Paint = { paint?: { color?: unknown; opacity?: unknown }; width?: unknown; dash?: unknown };
type MarkData = {
  ownFont?: unknown;
  diagram?: { ownStyle?: readonly string[]; mark?: { d?: unknown }; anchor?: { at: PortAnchor; self: PortAnchor; offset?: { x: number; y: number } } };
  fill?: Paint; stroke?: Paint; text?: unknown;
  style?: DrawnFace;
};

const DEFAULT_MARK_STROKE_WIDTH = 1.5;
const color = (p: Paint | undefined): string | undefined => (typeof p?.paint?.color === 'string' ? p.paint.color : undefined);
const sameAnchor = (a: PortAnchor, b: PortAnchor): boolean => a.u === b.u && a.v === b.v;

/** The path mark `data` draws. A stroke the same as `nodeStroke` on a mark with no fill is the default, left unset. */
function pathMark(data: MarkData, d: string, nodeStroke: string | undefined): DataMark {
  const fill = color(data.fill);
  const stroke = color(data.stroke);
  const opacity = data.fill?.paint?.opacity ?? data.stroke?.paint?.opacity;
  const width = data.stroke?.width;
  return {
    d,
    ...(fill !== undefined ? { fill } : {}),
    ...(stroke !== undefined && ((data.diagram?.ownStyle?.includes('stroke') ?? (fill !== undefined || stroke !== nodeStroke))) ? { stroke } : {}),
    ...(stroke !== undefined && typeof width === 'number' && width !== DEFAULT_MARK_STROKE_WIDTH ? { strokeWidth: width } : {}),
    ...(stroke !== undefined && Array.isArray(data.stroke?.dash) ? { dash: data.stroke.dash as number[] } : {}),
    ...(typeof opacity === 'number' ? { opacity } : {}),
  };
}

/** A text node's face, as its scene data holds it. */
export interface DrawnFace { fontFamily?: string; fontSize?: number; fontWeight?: number; fontStyle?: string; letterSpacing?: number }

/** What `face` sets apart from `font`, `undefined` for nothing. `ownSize` keeps its size even where `font`'s is the same. */
export function rowStyleOf(face: DrawnFace | undefined, font: { fontFamily: string; fontSize: number }, ownSize = false, ownFamily = false): RowTextStyle | undefined {
  const { fontSize = font.fontSize, fontFamily, fontWeight, fontStyle, letterSpacing } = face ?? {};
  const style: RowTextStyle = {
    ...(ownSize || fontSize !== font.fontSize ? { fontSize } : {}),
    ...(fontFamily !== undefined && (ownFamily || fontFamily !== font.fontFamily) ? { fontFamily } : {}),
    ...(fontWeight !== undefined ? (fontWeight === 700 ? { bold: true } : { weight: fontWeight }) : {}),
    ...(fontStyle === 'italic' ? { italic: true } : {}),
    // To six places, which takes off what multiplying by the size and dividing again adds.
    ...(letterSpacing ? { tracking: Number((letterSpacing / fontSize).toFixed(6)) } : {}),
  };
  return Object.keys(style).length > 0 ? style : undefined;
}

/** The text mark `data` draws, its face as far as it differs from the theme's. */
function textMark(data: MarkData, text: string, nodeText: string | undefined, theme: DiagramTheme): DataMark {
  const anchor = data.diagram!.anchor!;
  const face = data.style ?? {};
  const style = rowStyleOf(face, themeFont(theme), false, ownsFamily(data));
  const fill = color(data.fill);
  return {
    text,
    at: anchor.at,
    ...(!sameAnchor(anchor.self, anchor.at) ? { self: anchor.self } : {}),
    ...(anchor.offset !== undefined ? { offset: anchor.offset } : {}),
    ...(fill !== undefined && (data.diagram?.ownStyle?.includes('text') ?? fill !== nodeText) ? { color: fill } : {}),
    ...(style !== undefined ? { style } : {}),
  };
}

/** The marks drawn for `node`, in order; `colors` are the node's stroke and text, which a mark defaults to. */
export function readMarks(
  scene: ReadScene, node: ReadNode, colors: { stroke?: string | undefined; text?: string | undefined }, theme: DiagramTheme,
): DataMark[] {
  const marks: DataMark[] = [];
  for (const id of markIdsOf(scene, node)) {
    const data = (scene.get(id as never)!.data ?? {}) as MarkData;
    const d = data.diagram?.mark?.d;
    if (typeof d === 'string') marks.push(pathMark(data, d, colors.stroke));
    else if (typeof data.text === 'string' && data.diagram?.anchor !== undefined) marks.push(textMark(data, data.text, colors.text, theme));
  }
  return marks;
}

/** The ids of `node`'s marks in index order. A path mark is the node's child and a text mark stands beside it,
 *  so both lists are searched, and a gap left by a deleted mark hides none after it. */
function markIdsOf(scene: ReadScene, node: ReadNode): string[] {
  const prefix = `${node.id}/mark:`;
  const beside = node.parent === null ? scene.roots : scene.childrenOf(node.parent as never);
  const found = new Map<number, string>();
  for (const id of [...scene.childrenOf(node.id as never), ...beside, ...scene.roots]) {
    if (!id.startsWith(prefix)) continue;
    const index = id.slice(prefix.length);
    if (/^(0|[1-9]\d*)$/.test(index)) found.set(Number(index), id);
  }
  return [...found].sort(([a], [b]) => a - b).map(([, id]) => id);
}

export const ownsFamily = (data: { ownFont?: unknown }): boolean =>
  Array.isArray(data.ownFont) && data.ownFont.includes('family');
