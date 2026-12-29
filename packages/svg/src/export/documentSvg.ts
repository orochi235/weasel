/**
 * A whole document as an SVG file weasel reopens as the scene it was, or a selection of it.
 */
import { documentOf, pageRunOf, pagesBounds, pagesOf, placedPagesOf, type PageLayoutOptions, type RenderDiagnostic, type RenderDiagnosticSink } from '@weasel-js/core';
import { layoutTextPose } from '@weasel-js/text';
import {
  captureExport, exportBackgroundOf, exportReporter,
  type ExportBackground, type ExportOptions, type ExportScene,
} from '@weasel-js/export';
import { documentSvgNodes, type DocumentSvgNodesOptions } from './documentSvgNodes';
import { SCENE_META_NAMESPACES } from '../meta/sceneMeta';
import { besideSceneNamespaces } from '../meta/readMeta';
import { backgroundSvgNode, pagesDocumentMeta } from '../meta/sceneMetaPages';
import { serializeSvg } from '../write/serialize';
import { mergeMeta } from '../meta/mergeMeta';
import { svgBoundsOf } from '../write/serializeBounds';
import { withTrimsDrawn } from '../stroke/trimmedStroke';
import { withFramesWrapped } from '../geometry/framedWrite';
import type { SerializeOptions } from '../write/serializeOptions';
import type { SvgNode } from '../types';
import { warmSvg } from '../write/warm';
import { withBoxesMeasured } from '../text/lateBox';

/** Options for {@link exportDocumentSvg}. */
export interface ExportDocumentSvgOptions
  extends Pick<SerializeOptions, 'title' | 'pretty' | 'text' | 'namespaces' | 'documentMeta'>,
  Pick<DocumentSvgNodesOptions, 'painters' | 'roots'>, Pick<ExportOptions, 'onDiagnostic' | 'strict'> {
  /** The color painted under each page, or under the whole drawing in a document without pages, or a
   *  function reading it from the document drawn. Default none. Never written with `roots`. */
  background?: ExportBackground;
}

/** How `doc` lays its pages out, where the first starts and whether content may sit outside them included; nothing it does not state. */
function pageRunSettings(doc: ExportScene): PageLayoutOptions & { pasteboard?: boolean } {
  const run = pageRunOf(doc);
  const pasteboard = run === null ? undefined : doc.get(run)!.pageRun!.pasteboard;
  return { ...pagesOf(doc)?.layout, ...(pasteboard ? { pasteboard } : {}) };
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
 * vocabulary beside the scene's: another URI for `wzs`, or another prefix for its URI, is reported and not used.
 */
export async function exportDocumentSvg(scene: ExportScene, opts: ExportDocumentSvgOptions = {}): Promise<string> {
  const { background, painters, roots, onDiagnostic, strict, namespaces, documentMeta, ...rest } = opts;
  const reporter = exportReporter({ ...(onDiagnostic ? { onDiagnostic } : {}), ...(strict !== undefined ? { strict } : {}) });
  const said = (report: RenderDiagnosticSink) => (message: string) => report({ kind: 'unsupported', subject: 'svg', message });
  const written = { ...rest, textLayout: layoutTextPose };
  /** What `doc` draws, read now, and `finish`, which fits the file to it with the faces loaded by then and writes it. */
  const read = (doc: ExportScene, report: RenderDiagnosticSink): { content: SvgNode[]; finish: () => string } => {
    const content = documentSvgNodes(doc, { ...(painters ? { painters } : {}), ...(roots ? { roots } : {}), onWarn: said(report) });
    const pages = roots ? [] : placedPagesOf(doc as never);
    const color = roots ? null : exportBackgroundOf(background, doc);
    const declared = { ...SCENE_META_NAMESPACES, ...Object.fromEntries(besideSceneNamespaces(namespaces, 'written', said(report))) };
    const meta = roots ? documentMeta : mergeMeta(pagesDocumentMeta(pages, pageRunSettings(doc)), documentMeta, declared);
    const finish = (): string => {
      const drawn = withBoxesMeasured(content);
      const box = pagesBounds(pages) ?? svgBoundsOf(withTrimsDrawn(withFramesWrapped(drawn)), layoutTextPose);
      const under = color === null ? [] : (pages.length > 0 ? pages : [box]).map((r) => backgroundSvgNode(color, r));
      return serializeSvg([...under, ...drawn], {
        ...written,
        viewBox: { x: box.x, y: box.y, width: box.width, height: box.height },
        width: box.width,
        height: box.height,
        namespaces: declared,
        ...(meta ? { documentMeta: meta } : {}),
        onWarn: said(report),
      });
    };
    return { content, finish };
  };
  if (roots) {
    const heard: RenderDiagnostic[] = [];
    const hear = (d: RenderDiagnostic) => { heard.push(d); };
    const { content, finish } = read(documentOf(scene), hear);
    await warmSvg(content, written, hear);
    const svg = finish();
    heard.forEach(reporter.report);
    reporter.settle();
    return svg;
  }
  const svg = await captureExport(scene, [], {
    // What these nodes cannot hold is said when `read` writes them.
    warm: (doc, _r, report) => warmSvg(read(doc, () => {}).content, written, report),
    read: (doc, _r, report) => read(doc, report).finish(),
  }, reporter.report);
  reporter.settle();
  return svg;
}
