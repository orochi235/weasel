/**
 * A whole document as an SVG file weasel reopens as the scene it was, or a selection of it.
 */
import { documentOf, pagesBounds, placedPagesOf, type RenderDiagnostic, type RenderDiagnosticSink } from '@weasel-js/core';
import { getOwn, setOwn } from '@weasel-js/registry';
import { layoutTextPose } from '@weasel-js/text';
import {
  captureExport, exportBackgroundOf, exportReporter,
  type ExportBackground, type ExportOptions, type ExportScene,
} from '@weasel-js/export';
import { documentSvgNodes, type DocumentSvgNodesOptions } from './documentSvgNodes';
import { SCENE_META_NAMESPACES } from './sceneMeta';
import { backgroundSvgNode, pagesDocumentMeta } from './sceneMetaPages';
import { serializeSvg } from './serialize';
import { svgBoundsOf } from './serializeBounds';
import { withTrimsDrawn } from './trimmedStroke';
import type { SerializeOptions } from './serializeOptions';
import type { NamespaceMeta, SvgNode } from './types';
import { warmSvg } from './warm';

/** Options for {@link exportDocumentSvg}. */
export interface ExportDocumentSvgOptions
  extends Pick<SerializeOptions, 'title' | 'pretty' | 'text' | 'namespaces' | 'documentMeta'>,
  Pick<DocumentSvgNodesOptions, 'painters' | 'roots'>, Pick<ExportOptions, 'onDiagnostic' | 'strict'> {
  /** The color painted under each page, or under the whole drawing in a document without pages, or a
   *  function reading it from the document drawn. Default none. Never written with `roots`. */
  background?: ExportBackground;
}

/** `a` and `b` together, each prefix's attributes and elements merged, `b`'s winning. */
function mergeMeta(a: NamespaceMeta, b: NamespaceMeta | undefined): NamespaceMeta {
  const out: NamespaceMeta = { ...a };
  for (const [prefix, bucket] of Object.entries(b ?? {})) {
    const have = getOwn(out, prefix);
    setOwn(out, prefix, {
      ...(have?.attrs || bucket.attrs ? { attrs: { ...have?.attrs, ...bucket.attrs } } : {}),
      ...(have?.elements || bucket.elements ? { elements: { ...have?.elements, ...bucket.elements } } : {}),
    });
  }
  return out;
}

/**
 * Write `scene`'s document as an SVG file that `parseSvg` and `svgNodesToKitDrafts` reopen as the scene it
 * was. The `viewBox` spans every page, each page's content is a group clipped to it, and the root lists the
 * pages as `wzs:page` elements; a document without pages spans what it draws. `background` is written first
 * under each page, marked as the page's, so a reader draws it and weasel reads it back as a color
 * (`svgDocumentBackground`). See {@link documentSvgNodes} for how each node is written.
 *
 * With `roots`, it writes those nodes and what is under them, fitted to their ink (strokes and marker heads
 * included), with no pages and no background: a selection, as a clipboard carries it. A selection is read
 * when this is called, as a copy is, so an edit made while it loads, a Cut's delete included, reaches none
 * of it.
 *
 * It waits for the paint kinds and faces the document needs, writes text in the lines the canvas lays it
 * out into, and otherwise writes one revision of the document, as every export does: see `captureExport`. What failed
 * to load, and what SVG cannot hold, goes to `onDiagnostic`, and the file is written without it; a `strict`
 * export rejects with `ExportIncompleteError` instead. `namespaces` and `documentMeta` add a consumer's own
 * vocabulary beside the scene's.
 */
export async function exportDocumentSvg(scene: ExportScene, opts: ExportDocumentSvgOptions = {}): Promise<string> {
  const { background, painters, roots, onDiagnostic, strict, namespaces, documentMeta, ...rest } = opts;
  const reporter = exportReporter({ ...(onDiagnostic ? { onDiagnostic } : {}), ...(strict !== undefined ? { strict } : {}) });
  const said = (report: RenderDiagnosticSink) => (message: string) => report({ kind: 'unsupported', subject: 'svg', message });
  const write = (doc: ExportScene, report: RenderDiagnosticSink): { nodes: SvgNode[]; serialize: SerializeOptions } => {
    const content = documentSvgNodes(doc, { ...(painters ? { painters } : {}), ...(roots ? { roots } : {}), onWarn: said(report) });
    const pages = roots ? [] : placedPagesOf(doc as never);
    const box = pagesBounds(pages) ?? svgBoundsOf(withTrimsDrawn(content), layoutTextPose);
    const color = roots ? null : exportBackgroundOf(background, doc);
    const under = color === null ? [] : (pages.length > 0 ? pages : [box]).map((r) => backgroundSvgNode(color, r));
    const meta = roots ? documentMeta : mergeMeta(pagesDocumentMeta(pages), documentMeta);
    return {
      nodes: [...under, ...content],
      serialize: {
        ...rest,
        viewBox: { x: box.x, y: box.y, width: box.width, height: box.height },
        width: box.width,
        height: box.height,
        namespaces: { ...SCENE_META_NAMESPACES, ...namespaces },
        ...(meta ? { documentMeta: meta } : {}),
        textLayout: layoutTextPose,
        onWarn: said(report),
      },
    };
  };
  if (roots) {
    const heard: RenderDiagnostic[] = [];
    const hear = (d: RenderDiagnostic) => { heard.push(d); };
    const { nodes, serialize } = write(documentOf(scene), hear);
    await warmSvg(nodes, serialize, hear);
    const svg = serializeSvg(nodes, serialize);
    heard.forEach(reporter.report);
    reporter.settle();
    return svg;
  }
  const svg = await captureExport(scene, [], {
    // What these nodes cannot hold is said when `read` writes them.
    warm: (doc, _r, report) => {
      const { nodes, serialize } = write(doc, () => {});
      return warmSvg(nodes, serialize, report);
    },
    read: (doc, _r, report) => {
      const { nodes, serialize } = write(doc, report);
      return serializeSvg(nodes, serialize);
    },
  }, reporter.report);
  reporter.settle();
  return svg;
}
