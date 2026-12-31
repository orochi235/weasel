/**
 * `RenderLayer` that fills/strokes `Path` instances. Mirrors the shape of
 * `createTextLayer`: caller hands over a `getNodes()` enumerator and a
 * `getPath(node)` lookup; the layer iterates and renders. Fill and
 * stroke are looked up per node so consumers can keep the path geometry
 * separate from the visual style record (the typical scene-graph layout).
 */

import { type DrawCommand } from '@weasel-js/renderer';
import { type CommandStroke, type CommandFill, type VertexWidth } from '@weasel-js/paint';
import { subscribeToSources, type RenderLayer } from 'core/layers/render';
import { paintOverrideSources, pathColorsOrBase, type PaintOverrides } from 'canvas/nodeDraw/paintOverrides';
import { type Path, countPathAnchors } from '@weasel-js/geom';
import type { TrimOverride, VertexColorChannel } from '@weasel-js/animator';
import { overrideTrim } from 'canvas/nodeDraw/trimOverrides';
import { isDev } from '@weasel-js/react';

const PLACEHOLDER_FILL: CommandFill = { paint: { color: '#ffffff' } };
const PLACEHOLDER_STROKE: CommandStroke = { paint: { color: '#ffffff' }, width: 1 };


/** Options for `createPathLayer`. Its animated paint, typically an animator,
 *  comes before `getVertexColors`, `getStrokeVertexColors` and `getStroke`'s
 *  trim; a function-form color override receives the base colors and the
 *  timestamp `now` gives. Both registries use a node's string ID or {@link pathLayerIndexKey}
 *  for an anonymous token. The `@weasel-js/path-layer/index/` prefix is reserved for these keys.
 *  The layer repaints for a `set` or `clear` on either registry. */
export interface CreatePathLayerOptions<T> extends PaintOverrides {
  id?: string;
  label?: string;
  getNodes: () => readonly T[];
  getPath: (node: T) => Path;
  /** Per-node fill. Return `null`/`undefined` to skip filling. */
  getFill?: (node: T) => CommandFill | null | undefined;
  /** Per-node stroke. Return `null`/`undefined` to skip stroking. */
  getStroke?: (node: T) => CommandStroke | null | undefined;
  /** Optional per-node hide hook (e.g., suppress while editing). */
  isHidden?: (node: T) => boolean;
  /**
   * Per-node fill vertex-color array, flat RGBA-per-path-anchor, in
   * 0..1 floats (same color space as `PathDrawCommand.vertexColors`).
   * Length must be `4 × countPathAnchors(getPath(node))`. When set and
   * `getFill` returns null/undefined, a white placeholder fill is
   * synthesized so the renderer's per-vertex shader path activates.
   */
  getVertexColors?: (node: T) => number[] | null | undefined;
  /**
   * Per-node stroke vertex-color array, flat RGBA-per-path-anchor, in
   * 0..1 floats (same color space as `Stroke.vertexColors`).
   * Length must be `4 × countPathAnchors(getPath(node))`. When set and
   * `getStroke` returns null/undefined, a white 1px placeholder stroke
   * is synthesized.
   */
  getStrokeVertexColors?: (node: T) => number[] | null | undefined;
  /**
   * Per-node stroke vertex-width array (one `VertexWidth` per anchor: a
   * width, or a `{ left, right }` pair).
   * Length must be `countPathAnchors(getPath(node))`. The tessellator
   * interpolates half-widths along each segment for tapered strokes.
   * When set and `getStroke` returns null/undefined, a 1px placeholder
   * stroke is synthesized so the per-anchor widths take effect.
   */
  getStrokeVertexWidths?: (node: T) => VertexWidth[] | null | undefined;
  /** Clock used to timestamp function-form color overrides. Defaults to
   *  `performance.now`. Override in tests. */
  now?: () => number;
}

/** `base` with the per-anchor arrays that validated, and a trim override's edges. */
function strokeWith(
  base: CommandStroke,
  vertexColors: readonly number[] | undefined,
  vertexWidths: VertexWidth[] | null,
  override: TrimOverride | undefined,
): CommandStroke {
  const trim = overrideTrim(base.trim, override);
  const stroke = {
    ...base,
    ...(vertexColors !== undefined ? { vertexColors: vertexColors as number[] } : {}),
    ...(vertexWidths != null ? { vertexWidths } : {}),
    ...(trim !== undefined ? { trim } : {}),
  };
  if (vertexColors === undefined && base.vertexColors !== undefined) delete stroke.vertexColors;
  return stroke;
}

/** The animation key of an anonymous path-layer token at `index` in `getNodes()`. */
export function pathLayerIndexKey(index: number): string {
  return `@weasel-js/path-layer/index/${index}`;
}

/** The id overrides key `node` by: its string `id` where it has one, else its index. A token is opaque, so
 *  `null` or a primitive is as good as an object. */
function tokenId(node: unknown, idx: number): string {
  const id = node == null ? undefined : (node as { id?: unknown }).id;
  return typeof id === 'string' ? id : pathLayerIndexKey(idx);
}

/** Build a `RenderLayer` that fills/strokes `Path` instances enumerated from a node list. */
export function createPathLayer<T>(opts: CreatePathLayerOptions<T>): RenderLayer<unknown> {
  const {
    id = 'paths', label = 'Paths',
    getNodes, getPath, getFill, getStroke, isHidden,
    getVertexColors, getStrokeVertexColors, getStrokeVertexWidths,
    colorOverrides, trimOverrides,
    now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  } = opts;
  // The mismatches the last draw warned of; each draw keeps only the ones it meets again.
  let warned = new Set<string>();
  let meeting = new Set<string>();
  const dev = isDev();
  const warnOnce = (key: string, message: string): void => {
    if (!meeting.has(key) && !warned.has(key)) console.warn(message);
    meeting.add(key);
  };
  const validPalette = (
    nodeId: string, channel: VertexColorChannel, colors: readonly number[] | undefined, expected: number,
    base?: readonly number[],
  ): readonly number[] | undefined => {
    const valid = pathColorsOrBase(colors, expected, base);
    if (dev && colors !== undefined && valid !== colors) {
      warnOnce(
        `${nodeId}:${channel}`,
        `[createPathLayer ${id}] node ${nodeId}: ${channel} vertexColors length ${colors.length}, expected ${expected}; dropping`,
      );
    }
    return valid;
  };
  const sources = paintOverrideSources({ colorOverrides, trimOverrides });

  return {
    id,
    label,
    ...(sources.length > 0 ? { subscribe: subscribeToSources(sources) } : {}),
    draw: () => {
      const children: DrawCommand[] = [];
      const nodes = getNodes();
      for (let idx = 0; idx < nodes.length; idx++) {
        const node = nodes[idx];
        if (isHidden?.(node)) continue;
        const path = getPath(node);
        const fillFromHook = getFill?.(node);
        const strokeFromHook = getStroke?.(node);
        const strokeVWidths = getStrokeVertexWidths?.(node);
        const nodeId = tokenId(node, idx);
        const anchorCount = countPathAnchors(path);
        const expectedLen = 4 * anchorCount;
        const tMs = colorOverrides ? now() : 0;

        const baseFillColors = validPalette(nodeId, 'fill', getVertexColors?.(node) ?? undefined, expectedLen);
        const hookStrokeColors = getStrokeVertexColors?.(node) ?? undefined;
        const baseStrokeColors = validPalette(nodeId, 'stroke', hookStrokeColors, expectedLen)
          ?? validPalette(nodeId, 'stroke', strokeFromHook?.vertexColors, expectedLen);
        const useVColors = colorOverrides
          ? validPalette(nodeId, 'fill', colorOverrides.resolve(nodeId, 'fill', baseFillColors, tMs), expectedLen, baseFillColors)
          : baseFillColors;
        const useStrokeVColors = colorOverrides
          ? validPalette(nodeId, 'stroke', colorOverrides.resolve(nodeId, 'stroke', baseStrokeColors, tMs), expectedLen, baseStrokeColors)
          : baseStrokeColors;

        const fill = fillFromHook ?? (useVColors !== undefined ? PLACEHOLDER_FILL : undefined);

        let useStrokeVWidths: VertexWidth[] | null = null;
        if (strokeVWidths != null) {
          if (strokeVWidths.length === anchorCount) {
            useStrokeVWidths = strokeVWidths;
          } else if (dev) {
            warnOnce(
              `${nodeId}:strokeWidths`,
              `[createPathLayer ${id}] node ${nodeId}: stroke vertexWidths length ${strokeVWidths.length}, expected ${anchorCount}; dropping`,
            );
          }
        }

        const baseStroke: CommandStroke | undefined =
          strokeFromHook != null ? strokeFromHook
          : (useStrokeVColors != null || useStrokeVWidths != null ? PLACEHOLDER_STROKE : undefined);

        const stroke = baseStroke && strokeWith(baseStroke, useStrokeVColors, useStrokeVWidths, trimOverrides?.resolve(nodeId));

        if (fill == null && stroke == null) continue;

        const command = { kind: 'path' as const, path, ...(stroke != null ? { stroke } : {}) };
        children.push(useVColors != null && fill?.paint !== undefined
          ? { ...command, fill: { ...fill, paint: fill.paint }, vertexColors: useVColors as number[] }
          : { ...command, ...(fill != null ? { fill } : {}) });
      }
      [warned, meeting] = [meeting, warned];
      meeting.clear();
      // World-space commands; drawLayers wraps in viewToMat3 automatically.
      return children;
    },
  };
}
