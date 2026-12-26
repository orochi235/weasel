/**
 * A document's pages and background in the scene vocabulary. The root holds one `<wzs:page id name width
 * height meta>` element per page, in page order, `meta` the page's own meta as JSON, and `wzs:page-run`, where the
 * document lays them out other than by default, how, as JSON. A page's background is a leading `<path>` filling the page,
 * marked `wzs:role="background"`, so a reader draws it and weasel reads it back as the document's color
 * rather than as a shape.
 */
import { pageLayoutFault, type Page, type PageLayoutOptions } from '@weasel-js/core';
import { withAlpha01 } from '@weasel-js/paint';
import type { Rect } from '@weasel-js/geom';
import { hasSceneRole, SCENE_META_PREFIX, SCENE_ROLES, sceneMetaBucketOf } from './sceneMeta';
import type { NamespacedElement, NamespaceMeta, ParseResult, SvgNode, SvgPathNode } from '../types';

/** The `wzs:page` elements listing `pages`. */
export function pageElements(pages: readonly Page[]): NamespacedElement[] {
  return pages.map((p) => ({
    attrs: {
      id: p.id,
      ...(p.name !== undefined ? { name: p.name } : {}),
      width: String(p.width),
      height: String(p.height),
      ...(p.meta && Object.keys(p.meta).length > 0 ? { meta: JSON.stringify(p.meta) } : {}),
    },
  }));
}

/** The document meta listing `pages`, laid out as `run` says where it says anything. */
export function pagesDocumentMeta(pages: readonly Page[], run: PageLayoutOptions & { pasteboard?: boolean } = {}): NamespaceMeta {
  const stated = Object.values(run).some((v) => v !== undefined);
  return { [SCENE_META_PREFIX]: { ...(stated ? { attrs: { 'page-run': JSON.stringify(run) } } : {}), elements: { page: pageElements(pages) } } };
}

const isPageSide = (n: number): boolean => Number.isFinite(n) && n > 0;

/** The pages a parsed document lists, or `undefined` when it lists none, or one it cannot read: a page with
 *  no id, an id twice, or a side that is not finite and positive. */
export function svgDocumentPages(parsed: Pick<ParseResult, 'documentMeta'>): Page[] | undefined {
  const elements = sceneMetaBucketOf(parsed.documentMeta)?.elements?.page;
  if (!elements?.length) return undefined;
  const seen = new Set<string>();
  const pages: Page[] = [];
  for (const { attrs } of elements) {
    const width = Number(attrs.width);
    const height = Number(attrs.height);
    const id = attrs.id;
    if (!id || seen.has(id) || !isPageSide(width) || !isPageSide(height)) return undefined;
    seen.add(id);
    const meta = pageMetaOf(attrs.meta);
    pages.push({ id, ...(attrs.name !== undefined ? { name: attrs.name } : {}), width, height, ...(meta ? { meta } : {}) });
  }
  return pages;
}

/** How a parsed document lays its pages out, as `createPageRun` takes it beside them: which way, how far apart, from where,
 *  and whether content may sit outside them. Empty where it says nothing, or nothing that can be read. */
export function svgDocumentPageLayout(parsed: Pick<ParseResult, 'documentMeta'>): PageLayoutOptions & { pasteboard?: boolean } {
  const text = sceneMetaBucketOf(parsed.documentMeta)?.attrs?.['page-run'];
  if (text === undefined) return {};
  try {
    const run: unknown = JSON.parse(text);
    if (pageLayoutFault(run) !== null) return {};
    const { pasteboard, ...layout } = run as PageLayoutOptions & { pasteboard?: unknown };
    return typeof pasteboard === 'boolean' ? { ...layout, pasteboard } : layout;
  } catch {
    return {};
  }
}

/** The page meta a `meta` attribute holds, or `undefined` where it holds none or none that reads as an object. */
function pageMetaOf(text: string | undefined): Record<string, unknown> | undefined {
  if (text === undefined) return undefined;
  try {
    const meta: unknown = JSON.parse(text);
    return meta !== null && typeof meta === 'object' && !Array.isArray(meta) ? (meta as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** A page's background as the node written first for it. */
export function backgroundSvgNode(color: string, rect: Rect): SvgPathNode {
  return {
    kind: 'path',
    path: { kind: 'rect', x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    fill: { kind: 'solid', color },
    meta: { [SCENE_META_PREFIX]: { attrs: { role: SCENE_ROLES.background } } },
  };
}

/** Whether `node` is a page's background. */
export function isBackgroundNode(node: SvgNode): node is SvgPathNode {
  return node.kind === 'path' && hasSceneRole(node, 'background');
}

/** The document's background color, from the first page background among its top nodes, with its fill's and its
 *  own opacity folded in; `undefined` when it has none in a single color. */
export function svgDocumentBackground(parsed: Pick<ParseResult, 'nodes'>): string | undefined {
  const node = parsed.nodes.find(isBackgroundNode);
  const fill = node?.fill;
  if (fill?.kind !== 'solid') return undefined;
  const alpha = (fill.opacity ?? 1) * (node?.opacity ?? 1);
  return alpha >= 1 ? fill.color : withAlpha01(fill.color, alpha);
}
