/** A template as a new scene, or as one more page of one. */
import {
  addOnPages, addPage, layoutPages, nextPageId, pagesOf, setPages, type AddNodeSpec, type Page, type Scene,
} from '@weasel-js/core';
import { DIAGRAM_TYPE_DOC_KEY, diagramThemeOf, diagramTypeDocValue, type DiagramTheme } from '@weasel-js/diagram';
import { documentSpecs, pageSpecs, type DocumentScene, type DocumentSpecsOptions } from '../toScene';
import type { PageTemplate } from './catalog';
import { contentPageOf } from '../fromScene';

/** A new document of one page made from `template`, as {@link documentSpecs} draws it, with the diagram type the
 *  template names. */
export function templateSpecs<TLayer extends string = 'main'>(
  template: PageTemplate, opts: DocumentSpecsOptions<TLayer> & { size?: { width: number; height: number } } = {},
): DocumentScene<TLayer> {
  const { size, ...draw } = opts;
  const scene = documentSpecs({ pages: [template.page('page-1', size)] }, draw);
  if (template.diagramType === undefined) return scene;
  return { ...scene, doc: { ...scene.doc, [DIAGRAM_TYPE_DOC_KEY]: diagramTypeDocValue(template.diagramType) } };
}

/** Options for {@link addTemplatePage}. */
export interface AddTemplatePageOptions<TLayer extends string = 'main'> extends DocumentSpecsOptions<TLayer> {
  /** Where the page goes in the page order. Default last. */
  index?: number;
  /** A graph page's size. Default the template's. */
  size?: { width: number; height: number };
  /** The theme to draw in. Default the one the scene names (`diagram:theme`), else the night theme. */
  theme?: DiagramTheme;
}

/** Adds a page made from `template` to `scene`, and what it draws on it, as one undo entry, `Add page`. Returns the new
 *  page's id. */
export function addTemplatePage<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, template: PageTemplate, opts: AddTemplatePageOptions<TLayer> = {},
): string {
  const { index, size, theme, ...rest } = opts;
  const draw = { ...rest, theme: theme ?? diagramThemeOf(scene) };
  const doc = pagesOf(scene as never);
  // A scene with content and no pages gets a page around that content first, so it stays off the template's page.
  const held = doc === null && scene.roots.length > 0 ? contentPageOf(scene as never) : null;
  const pages: readonly Page[] = doc?.pages ?? (held !== null ? [{ id: held.id, width: held.width, height: held.height }] : []);
  // The held page's run starts where the content is, since placing content on pages does not move it.
  const layout = held !== null ? { origin: { x: held.x, y: held.y } } : doc?.layout;
  const id = nextPageId(pages);
  const at = Math.max(0, Math.min(index ?? pages.length, pages.length));
  const placeAt = (page: Page) => layoutPages([...pages.slice(0, at), page, ...pages.slice(at)], layout)[at]!;
  const { page, specs } = pageSpecs(template.page(id, size), placeAt, draw);
  scene.batch('Add page', () => {
    if (held !== null) setPages(scene, { pages, layout });
    addPage(scene, page, { index: at });
    addOnPages(scene, specs as unknown as readonly AddNodeSpec<TData, TLayer, TPose>[]);
  });
  return id;
}
