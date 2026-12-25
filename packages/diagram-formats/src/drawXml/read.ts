/**
 * Reading draw-style XML: a file of `<diagram>` pages, each a graph model
 * written out or compressed, or one bare graph model.
 */
import type { LayoutDirection } from '@weasel-js/diagram';
import { freshId, Warnings } from '@weasel-js/registry';
import type { DocumentPage, ImportResult } from '../document';
import { DIRECTION_ATTR, UNNAMED_ATTR } from './cells';
import { readPage, type IdSpace } from './readPage';

const childElements = (el: Element): Element[] => Array.from(el.childNodes).filter((n): n is Element => n.nodeType === 1);

function parseXml(text: string, what: string): Element {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const error = doc.getElementsByTagName('parsererror')[0];
  if (error !== undefined) throw new Error(`${what} is not well-formed XML: ${(error.textContent ?? '').trim().split('\n')[0]}`);
  return doc.documentElement;
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  writer.write(bytes as unknown as BufferSource).then(() => writer.close()).catch(() => undefined);
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value as Uint8Array);
  }
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

/** A compressed page: base64 of raw deflate of the URI-encoded graph model. */
async function unpacked(content: string): Promise<string> {
  const binary = atob(content.replace(/\s+/g, ''));
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  const text = new TextDecoder().decode(await inflateRaw(bytes));
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** A `<diagram>` element's graph model, written out or compressed inside it. */
async function modelOf(diagram: Element, label: string): Promise<Element> {
  const model = childElements(diagram).find((c) => c.tagName === 'mxGraphModel');
  if (model !== undefined) return model;
  const content = (diagram.textContent ?? '').trim();
  if (content === '') throw new Error(`Page ${label} holds no graph model`);
  let xml: string;
  try {
    xml = await unpacked(content);
  } catch {
    throw new Error(`Page ${label} holds compressed content that does not inflate`);
  }
  const root = parseXml(xml, `The compressed content of page ${label}`);
  if (root.tagName !== 'mxGraphModel') throw new Error(`Page ${label} holds compressed content that is not a graph model`);
  return root;
}

const sizeOf = (model: Element, name: 'pageWidth' | 'pageHeight'): number | undefined => {
  const n = Number(model.getAttribute(name) ?? NaN);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

const DIRECTIONS: ReadonlySet<string> = new Set<LayoutDirection>(['down', 'up', 'right', 'left']);

function directionOf(model: Element, warnings: Warnings): LayoutDirection | undefined {
  const value = model.getAttribute(DIRECTION_ATTR);
  if (value === null) return undefined;
  if (DIRECTIONS.has(value)) return value as LayoutDirection;
  warnings.add(`A page direction a diagram does not have was dropped: ${value}.`);
  return undefined;
}

function pageOf(model: Element, id: string, name: string | undefined, ids: IdSpace, warnings: Warnings): DocumentPage {
  const width = sizeOf(model, 'pageWidth');
  const height = sizeOf(model, 'pageHeight');
  const direction = directionOf(model, warnings);
  const page = readPage(model, {
    id, ...(name !== undefined ? { name } : {}), ...(width !== undefined ? { width } : {}), ...(height !== undefined ? { height } : {}),
  }, ids, warnings);
  return direction !== undefined && page.kind === 'graph' ? { ...page, direction } : page;
}

/**
 * Reads draw-style XML into a document: a page per `<diagram>`, or one for a
 * bare graph model. A page is unnamed only where its name is the one its
 * `weaselUnnamed` mark says it was written under for having none, so a name
 * an author gave, `Page 1` included, is kept whatever place the page is in,
 * and a page renamed in a draw app keeps its new name. An `<mxfile>` with no
 * `<diagram>` is a document of no pages, with a warning, since a document may
 * have none and the writer writes one so. Throws on text that is not
 * well-formed XML, on another root element, and on a page that holds no graph
 * model.
 */
export async function readDrawXml(text: string): Promise<ImportResult> {
  const root = parseXml(text, 'The file');
  const warnings = new Warnings();
  const ids: IdSpace = new Set();
  // Every id a page declares is held before any is handed out, so a page with none never takes a later page's.
  const declared = root.tagName === 'mxfile' ? childElements(root).filter((c) => c.tagName === 'diagram').map((d) => d.getAttribute('id')) : [];
  const pageIds: IdSpace = new Set(declared.filter((id): id is string => id !== null));
  const pageUsed = new Set<string>();
  const pageId = (want: string | null, index: number): string => {
    const id = want === null ? (pageIds.has(`page-${index + 1}`) ? freshId('page', pageIds, { from: 2 }) : `page-${index + 1}`)
      : pageUsed.has(want) ? freshId(want, pageIds, { from: 2 }) : want;
    pageIds.add(id);
    pageUsed.add(id);
    return id;
  };
  const pages: DocumentPage[] = [];
  if (root.tagName === 'mxGraphModel') {
    pages.push(pageOf(root, pageId(null, 0), undefined, ids, warnings));
  } else if (root.tagName === 'mxfile') {
    const diagrams = childElements(root).filter((c) => c.tagName === 'diagram');
    if (diagrams.length === 0) warnings.add('The file has no pages.');
    for (const [i, diagram] of diagrams.entries()) {
      const given = diagram.getAttribute('name');
      const name = given === null || given === diagram.getAttribute(UNNAMED_ATTR) ? undefined : given;
      const model = await modelOf(diagram, `"${given ?? i + 1}"`);
      pages.push(pageOf(model, pageId(diagram.getAttribute('id'), i), name, ids, warnings));
    }
  } else {
    throw new Error(`A draw-style XML file has an mxfile or mxGraphModel root element, not <${root.tagName}>`);
  }
  return { document: { pages }, warnings: warnings.all() };
}
