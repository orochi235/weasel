/**
 * A document's pages and background in the scene vocabulary. The root holds one `<wzs:page page-id name width
 * height meta>` element per page, in page order, `meta` the page's own meta as JSON, and `wzs:page-run`, where the
 * document lays them out other than by default, how, as JSON. A page's background is a leading `<path>` filling the page,
 * marked `wzs:role="background"`, so a reader draws it and weasel reads it back as the document's color
 * rather than as a shape.
 */
import { pageLayoutFault, pagesDocFault, type Page, type PageLayoutOptions } from '@weasel-js/core';
import { withAlpha01 } from '@weasel-js/paint';
import type { Rect } from '@weasel-js/geom';
import { hasSceneRole, SCENE_META_PREFIX, SCENE_ROLES, sceneMetaBucketOf, sceneMetaOf } from './sceneMeta';
import type { NamespacedElement, NamespaceMeta, ParseResult, SvgGroupNode, SvgNode, SvgPathNode } from '../types';

/** The `wzs:page` elements listing `pages`. */
export function pageElements(pages: readonly Page[]): NamespacedElement[] {
  return pages.map((p) => ({
    attrs: {
      'page-id': p.id,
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

const pageSideOf = (text: string | undefined): number => text?.trim() ? Number(text) : NaN;

/** The pages a parsed document lists, or `undefined` when it lists none or the list fails core's page validation. */
export function svgDocumentPages(parsed: Pick<ParseResult, 'documentMeta'>): Page[] | undefined {
  const elements = sceneMetaBucketOf(parsed.documentMeta)?.elements?.page;
  if (!elements?.length) return undefined;
  const pages = elements.map(({ attrs }) => {
    const meta = pageMetaOf(attrs.meta);
    return {
      id: attrs['page-id'] ?? attrs.id,
      width: pageSideOf(attrs.width),
      height: pageSideOf(attrs.height),
      ...(attrs.name !== undefined ? { name: attrs.name } : {}),
      ...(meta ? { meta } : {}),
    };
  });
  return pagesDocFault({ pages }) === null ? pages : undefined;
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

/** The page id a page's group names, or `undefined` for any other group. */
export function scenePageOf(n: SvgGroupNode): string | undefined {
  return hasSceneRole(n, 'page') ? sceneMetaOf(n)!['page-id'] : undefined;
}

/** Whether `node` is a page's background. */
export function isBackgroundNode(node: SvgNode): node is SvgPathNode {
  return node.kind === 'path' && hasSceneRole(node, 'background');
}

/** The first visible background path in document order, at the top or directly inside a page group. */
function visibleBackground(nodes: readonly SvgNode[]): { node: SvgPathNode; pageOpacity: number } | undefined {
  const visible = (node: SvgNode): node is SvgPathNode => !node.hidden && isBackgroundNode(node);
  for (const node of nodes) {
    if (visible(node)) return { node, pageOpacity: 1 };
    if (node.kind !== 'group' || node.hidden || scenePageOf(node) === undefined) continue;
    const child = node.children.find(visible);
    if (child) return { node: child, pageOpacity: node.opacity ?? 1 };
  }
  return undefined;
}

/** The document's background color, with the fill's, path's, and page group's opacity folded in. */
export function svgDocumentBackground(parsed: Pick<ParseResult, 'nodes'>): string | undefined {
  const background = visibleBackground(parsed.nodes);
  const fill = background?.node.fill;
  if (!background || fill?.kind !== 'solid') return undefined;
  const alpha = (fill.opacity ?? 1) * (background.node.opacity ?? 1) * background.pageOpacity;
  return alpha >= 1 ? fill.color : withAlpha01(fill.color, alpha);
}
