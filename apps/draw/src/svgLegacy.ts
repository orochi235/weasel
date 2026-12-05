/**
 * Files WeaselDraw saved before its scene vocabulary moved into `@weasel-js/svg`: what they carry under
 * the `wd:` namespace, rewritten into the kit's `wzs:` one so the kit's import reads it. Only draw ever
 * wrote `wd:`, so the kit knows nothing of it.
 *
 * The rewrite is one for one, but for a node's scene id (`wd:leaf-id`, `wd:group-id`), which becomes
 * the element's own `id`; a polygon's or star's `wd:tool` and `wd:params-*`, which become its
 * generator; and a text's `wd:line-height`, which goes into its style.
 */
import type { ShapeGenerator } from '@weasel-js/core';
import {
  generatorAttrs, SCENE_META_PREFIX,
  type NamespaceMeta, type ParseResult, type SvgNode,
} from '@weasel-js/svg';

/** The namespace draw wrote its metadata under, which Open still reads. */
export const LEGACY_DRAW_NS = 'https://weaseldraw.app/svg-ext';
export const LEGACY_DRAW_NAMESPACES = { wd: LEGACY_DRAW_NS } as const;

type Attrs = Record<string, string>;

/** The `wd:` attributes that pass to `wzs:` as they are. */
const SAME = [
  'label', 'locked', 'corners', 'corner-anchors', 'edge', 'shadow', 'min-size', 'effect', 'depends-on', 'role', 'page-id',
] as const;

/** The generator a polygon's or star's `wd:tool` and `wd:params-*` name. Params without a rotation could
 *  not place the shape again, and a fractional count or a ratio outside (0, 1] would redraw another shape on
 *  the next edit, so those open as plain geometry. */
function generatorOfParams(attrs: Attrs): ShapeGenerator | undefined {
  const num = (key: 'params-rotation' | 'params-sides' | 'params-points' | 'params-ratio') => Number(attrs[key] ?? '');
  const count = (key: 'params-sides' | 'params-points') => (Number.isInteger(num(key)) && num(key) >= 3 ? num(key) : undefined);
  const rotation = num('params-rotation');
  if (attrs['params-rotation'] === undefined || !Number.isFinite(rotation)) return undefined;
  const sides = count('params-sides');
  if (attrs.tool === 'polygon' && sides !== undefined) return { kind: 'polygon', sides, rotation };
  const points = count('params-points');
  const ratio = num('params-ratio');
  if (attrs.tool === 'star' && points !== undefined && ratio > 0 && ratio <= 1) return { kind: 'star', points, innerRadiusRatio: ratio, rotation };
  return undefined;
}

/** `meta` with its `wd:` attributes as `wzs:` ones, beside any `wzs:` it already holds. */
function rewriteMeta(meta: NamespaceMeta | undefined, attrs: Attrs): NamespaceMeta | undefined {
  const scene: Attrs = {};
  for (const key of SAME) if (attrs[key] !== undefined) scene[key] = attrs[key];
  const generator = generatorOfParams(attrs);
  if (generator) Object.assign(scene, generatorAttrs(generator));
  const { wd: _wd, ...rest } = meta ?? {};
  if (Object.keys(scene).length === 0) return Object.keys(rest).length > 0 ? rest : undefined;
  return { ...rest, [SCENE_META_PREFIX]: { ...rest[SCENE_META_PREFIX], attrs: { ...scene, ...rest[SCENE_META_PREFIX]?.attrs } } };
}

function rewriteNode(node: SvgNode): SvgNode {
  const attrs = node.meta?.wd?.attrs;
  const children = node.kind === 'group' ? { children: node.children.map(rewriteNode) } : {};
  if (attrs === undefined && node.meta?.wd === undefined) return { ...node, ...children } as SvgNode;
  const meta = rewriteMeta(node.meta, attrs ?? {});
  const carried = attrs?.['leaf-id'] ?? (node.kind === 'group' ? attrs?.['group-id'] : undefined);
  const lineHeight = Number.parseFloat(attrs?.['line-height'] ?? '');
  const out = { ...node, ...children, ...(node.id === undefined && carried !== undefined ? { id: carried } : {}) } as SvgNode;
  if (meta) out.meta = meta;
  else delete out.meta;
  if (out.kind === 'text' && Number.isFinite(lineHeight)) out.style = { ...out.style, lineHeight };
  return out;
}

/**
 * `parsed`, parsed with {@link LEGACY_DRAW_NAMESPACES}, with what a file from before the kit's scene
 * vocabulary carries under `wd:` read as the kit reads `wzs:`. Its page list moves to `wzs:page`; its
 * `wd:paperSize`, which the kit has no word for, stays where {@link legacyPaperSize} reads it.
 */
export function withLegacyDrawMeta(parsed: ParseResult): ParseResult {
  const pages = parsed.documentMeta?.wd?.elements?.page;
  const own = parsed.documentMeta?.[SCENE_META_PREFIX];
  const documentMeta = pages?.length && !own?.elements?.page
    ? { ...parsed.documentMeta, [SCENE_META_PREFIX]: { ...own, elements: { ...own?.elements, page: pages } } }
    : parsed.documentMeta;
  return { ...parsed, nodes: parsed.nodes.map(rewriteNode), ...(documentMeta ? { documentMeta } : {}) };
}

/** The `wd:paperSize` a file declares on its root, which draw still writes for readers from before pages. */
export const legacyPaperSize = (parsed: Pick<ParseResult, 'documentMeta'>): string | undefined =>
  parsed.documentMeta?.wd?.attrs?.paperSize;
