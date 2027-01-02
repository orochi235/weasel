/**
 * `@weasel-js/diagram-formats` — `@weasel-js/diagram` scenes to and from
 * files: the interchange document every format reads and writes, the formats
 * themselves, and one page as an SVG document or a PNG image, and every page as one PDF.
 *
 * @packageDocumentation
 */
export {
  formatFits, formatFitsKinds, requireGraphPage, graphPagesOf, writtenPage,
  type DiagramDocument, type DiagramFormat, type DocumentPage, type EmbedBase, type ExportResult, type GraphPage, type ImportResult, type PageBase, type PageLayout,
  type PageEmbed, type PageKind, type PlotPage, type ReadOptions, type SequencePage, type WriteOptions,
} from './document';
export { DIAGRAM_FORMATS, detectFormat, readDocument } from './formats';
export { DIAGRAM_JSON } from './jsonFormat';
export { DIAGRAM_DRAW_XML } from './drawXml/format';
export { DIAGRAM_MERMAID } from './mermaid/format';
export { readMermaidXychart } from './mermaid/xychart/read';
export { writeMermaidXychart } from './mermaid/xychart/write';
export { plotMeasureOf, plotThemeOf } from './plotPages';
export { DIAGRAM_DOT } from './dot/format';
export { GRAPH_PAGE_META_KEY, graphPageSettingsOf, graphPageTypeOf, type GraphPageSettings } from './graphPageMeta';
export { documentFromScene, type DocumentFromSceneOptions } from './fromScene';
export { scenePageKinds } from './pageKinds';
export { addDocumentScene, documentSpecs, pageSpecs, type DocumentScene, type DocumentSpecsOptions } from './toScene';
/** Core's `addOnPages`, kept here so imports of it from this package still work. */
export { addOnPages } from '@weasel-js/core';
export { PAGE_TEMPLATES, TEMPLATE_PAGE_SIZE, type PageTemplate, type PageTemplateGroup } from './templates/catalog';
export { addTemplatePage, templateSpecs, type AddTemplatePageOptions } from './templates/templateScene';
export {
  exportPagePng, exportPageSvg, exportPagesPdf, pageSvgNodes,
  type ExportPagePngOptions, type ExportPageSvgOptions, type ExportPagesPdfOptions, type PageExportScene, type PageRect, type PageSource, type PagesSource,
} from './pageSvg';
