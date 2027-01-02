/** A graph page's notation, diagram type, layout, and direction, kept on its scene page so they survive the scene. */
import type { Page } from '@weasel-js/core';
import { DIAGRAM_TYPES, diagramTypeOf, diagramTypeOfNotation, type DiagramType } from '@weasel-js/diagram';
import { getOwn } from '@weasel-js/registry';
import type { DocumentPage, GraphPage } from './document';

/** The key a scene page's `meta` holds a graph page's {@link GraphPageSettings} under. */
export const GRAPH_PAGE_META_KEY = 'diagram:graph';

/** What a graph page says beyond its data: how it is laid out and what it models. */
export type GraphPageSettings = Pick<GraphPage, 'direction' | 'layout' | 'notation' | 'type'>;

/** `page`'s settings as a scene page's `meta`, or `undefined` when it has none. */
export function graphPageMeta(page: DocumentPage): Page['meta'] {
  if (page.kind !== 'graph') return undefined;
  const { direction, layout, notation, type } = page;
  const settings: GraphPageSettings = {
    ...(direction !== undefined ? { direction } : {}),
    ...(layout !== undefined ? { layout } : {}),
    ...(notation !== undefined ? { notation } : {}),
    ...(type !== undefined ? { type } : {}),
  };
  return Object.keys(settings).length > 0 ? { [GRAPH_PAGE_META_KEY]: settings } : undefined;
}

/** The graph settings scene page `page` keeps; empty when it keeps none. */
export function graphPageSettingsOf(page: Pick<Page, 'meta'>): GraphPageSettings {
  return (page.meta?.[GRAPH_PAGE_META_KEY] as GraphPageSettings | undefined) ?? {};
}

/** The type a page names, explicitly or through its notation, with the document type as fallback. */
export function graphPageTypeOf(scene: Parameters<typeof diagramTypeOf>[0], page?: Pick<Page, 'meta'>): DiagramType {
  if (page === undefined) return diagramTypeOf(scene);
  const { type, notation } = graphPageSettingsOf(page);
  return (type === undefined ? undefined : getOwn(DIAGRAM_TYPES, type))
    ?? (notation === undefined ? null : diagramTypeOfNotation(notation))
    ?? diagramTypeOf(scene);
}
