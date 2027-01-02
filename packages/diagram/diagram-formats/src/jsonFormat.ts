/** The native format: a {@link DiagramDocument} written out as JSON, which carries everything the model holds. */
import { layoutPages } from '@weasel-js/core';
import { diagramThemeErrors, type DataEdge, type Outline } from '@weasel-js/diagram';
import { reviveTypedArrays, tagTypedArrays } from '@weasel-js/geom';
import { Warnings } from '@weasel-js/registry';
import { checkDataPageFields, checkFields, checkerOf } from './jsonFields';
import { embedProblem, plotDataProblem, sequenceDataProblem, withoutNulls } from './jsonPageData';
import type { CheckerOf } from './jsonPlotFields';
import { itemIdsOf, shiftEdge } from './shiftData';
import type { DiagramDocument, DiagramFormat, DocumentPage, ExportResult, GraphPage, ImportResult, PageKind } from './document';

const FORMAT = 'weasel-diagram';
/** 2 renamed a graph page's `groups` to `clusters` and its grid's `groupColumns` to `clusterColumns`. 3 measures a
 *  cross-page edge's waypoints, route, and label point from the page holding its `from` end, not from the world, and
 *  lets a graph page hold `embeds`. */
const VERSION = 3;
const KINDS: readonly PageKind[] = ['graph', 'sequence', 'plot'];

interface DiagramJson extends DiagramDocument {
  format: typeof FORMAT;
  version: number;
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const isDiagramJson = (value: unknown): value is Partial<DiagramJson> =>
  value !== null && typeof value === 'object' && (value as { format?: unknown }).format === FORMAT;

/** What keeps `page` from being drawn, as the end of a sentence, or `null` for none: an id, a finite size, and a `data`
 *  object, a graph's holding `nodes` and `edges` lists, and a sequence's or a plot's the lists it is drawn from. A sequence's fields
 *  are checked by `of` on the way. */
function pageProblem(page: Record<string, unknown>, kind: PageKind, version: number, of: CheckerOf): string | null {
  const label = typeof page.id === 'string' ? `${JSON.stringify(page.id)} ` : '';
  if (typeof page.id !== 'string') return 'with no string id';
  if (page.name !== undefined && typeof page.name !== 'string') return `${label}whose name is not a string`;
  for (const key of ['width', 'height'] as const) {
    const n = page[key];
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return `${label}whose ${key} is not a finite size`;
  }
  const data = page.data;
  if (data === null || typeof data !== 'object' || Array.isArray(data)) return `${label}with no data object`;
  if (kind === 'sequence') return sequenceDataProblem(data as Record<string, unknown>, label, of);
  if (kind === 'plot') return plotDataProblem(data as Record<string, unknown>, label);
  if (kind === 'graph') {
    if (page.type !== undefined && typeof page.type !== 'string') return `${label}whose diagram type is not a string`;
    const d = data as Record<string, unknown>;
    if (!Array.isArray(d.nodes) || !Array.isArray(d.edges)) return `${label}whose graph data has no nodes and edges lists`;
    if (!d.nodes.every(hasId)) return `${label}with a node that has no string id`;
    if (!d.edges.every(isEdge)) return `${label}with an edge that has no string from and to`;
    // A version 1 page holds its clusters as `groups`.
    const clusters = version < 2 ? 'groups' as const : 'clusters' as const;
    for (const key of [clusters, 'containers' as const]) {
      const list = d[key];
      if (list !== undefined && !(Array.isArray(list) && list.every(hasId))) return `${label}whose ${key} is not a list of items with string ids`;
    }
    const lists = [
      ...((d[clusters] ?? []) as Record<string, unknown>[]).map((c) => ({ item: c, members: c.members, required: true })),
      ...((d.containers ?? []) as Record<string, unknown>[]).map((c) => ({ item: c, members: c.members, required: false })),
    ];
    for (const { item, members, required } of lists) {
      if (!isIdList(members, required)) return `${label}whose ${JSON.stringify(item.id)} has no list of member ids`;
    }
    for (const c of (d.containers ?? []) as Record<string, unknown>[]) {
      const lanes = c.lanes;
      if (lanes === undefined) continue;
      if (!Array.isArray(lanes) || !lanes.every(hasId)) return `${label}whose ${JSON.stringify(c.id)} has lanes that are not a list of items with string ids`;
      const lane = (lanes as Record<string, unknown>[]).find((l) => !isIdList(l.members, false));
      if (lane !== undefined) return `${label}whose ${JSON.stringify(lane.id)} has no list of member ids`;
    }
    const embeds = page.embeds;
    if (embeds !== undefined && !Array.isArray(embeds)) return `${label}whose embeds is not a list`;
    for (const e of (embeds ?? []) as unknown[]) {
      const problem = embedProblem(e, label, of);
      if (problem !== null) return problem;
    }
  }
  return null;
}

/** Whether `value` is a list of ids, or, where it is not `required`, unset. */
const isIdList = (value: unknown, required: boolean): boolean =>
  (value === undefined && !required) || (Array.isArray(value) && value.every((m) => typeof m === 'string'));

function read(text: string): ImportResult {
  const json = parsed(text);
  if (!isDiagramJson(json)) throw new Error('Not a weasel diagram document');
  if (typeof json.version !== 'number') throw new Error(`A weasel diagram document with no numeric version (${JSON.stringify(json.version) ?? 'none'})`);
  if (!Number.isInteger(json.version) || json.version < 1) {
    throw new Error(`A weasel diagram document of version ${String(json.version)}, which no writer has produced`);
  }
  if (json.version > VERSION) {
    throw new Error(`A weasel diagram document of version ${String(json.version)}, newer than this reader's ${VERSION}`);
  }
  if (!Array.isArray(json.pages)) throw new Error('A weasel diagram document with no pages list');
  const warnings = new Warnings();
  const of = checkerOf(warnings);
  for (const [i, p] of (json.pages as unknown[]).entries()) {
    if (p === null || typeof p !== 'object' || Array.isArray(p)) throw new Error('A weasel diagram document with a page that is not an object');
    const kind = (p as { kind?: unknown }).kind;
    if (kind !== undefined && !(KINDS as readonly unknown[]).includes(kind)) {
      throw new Error(`A weasel diagram document with a page of kind ${JSON.stringify(kind)}, which this reader does not know`);
    }
    const problemOf = (page: unknown) => pageProblem(page as Record<string, unknown>, (kind as PageKind | undefined) ?? 'graph', json.version!, of);
    let problem = problemOf(p);
    if (problem !== null) {
      // A chart's missing value is one until it is read as `NaN`.
      const mended = restored(p);
      if (problemOf(mended) === null) {
        problem = null;
        (json.pages as unknown[])[i] = mended;
      }
    }
    if (problem !== null) throw new Error(`A weasel diagram document with a page ${problem}`);
  }
  const cross = (json as { crossPageEdges?: unknown }).crossPageEdges;
  if (cross !== undefined && !(Array.isArray(cross) && cross.every(isEdge))) {
    throw new Error('A weasel diagram document whose crossPageEdges is not a list of edges with string from and to');
  }
  const repeated = repeatedId(json.pages as Record<string, unknown>[], json.version, cross);
  if (repeated !== null) throw new Error(`A weasel diagram document that uses the id ${JSON.stringify(repeated)} twice`);
  const theme = (json as { theme?: unknown }).theme;
  if (theme !== undefined && typeof theme !== 'string') {
    const errors = diagramThemeErrors(theme);
    if (errors.length > 0) throw new Error(`A weasel diagram document whose theme does not check: ${errors.join('; ')}`);
  }
  const { version } = json as DiagramJson;
  // Files written before pages had kinds hold only graphs.
  const pages = (json as DiagramJson).pages.map((p) => {
    const page = { ...p, kind: p.kind ?? 'graph' } as DocumentPage;
    if (page.kind !== 'graph') {
      return withPaths(checkDataPageFields(page, of) ? restored(page) as DocumentPage : page, readPath);
    }
    const graph = version < 2 ? upgradeV1Page(page) as GraphPage : page;
    const { paths, nulls } = checkFields(graph, warnings, of);
    return paths || graph.embeds !== undefined ? withPaths(nulls ? restored(graph) as GraphPage : graph, readPath) : graph;
  });
  const crossPageEdges = cross === undefined ? undefined : version < 3 ? upgradeV2CrossPageEdges(pages, cross as DataEdge[]) : cross as DataEdge[];
  const document: DiagramDocument = {
    pages,
    ...(crossPageEdges !== undefined ? { crossPageEdges } : {}),
    ...(theme !== undefined ? { theme: theme as DiagramDocument['theme'] } : {}),
  };
  return { document, warnings: warnings.all() };
}

/** `page` with the data of its chart or sequence, and of those among its shapes, {@link withoutNulls}. */
function restored(page: unknown): unknown {
  if (!isRecord(page)) return page;
  const data = (item: unknown) => (isRecord(item) && 'data' in item ? { ...item, data: withoutNulls(item.data) } : item);
  if (page.kind === 'plot' || page.kind === 'sequence') return data(page);
  return Array.isArray(page.embeds) ? { ...page, embeds: page.embeds.map(data) } : page;
}

/** `items` with every outline path, which holds typed arrays, as `each` answers it. */
const outlined = <T extends { readonly outline?: Outline }>(items: readonly T[], each: (outline: unknown) => unknown): readonly T[] =>
  (items.some((n) => typeof n.outline === 'object') ? items.map((n) => (isRecord(n.outline) ? { ...n, outline: each(n.outline) as Outline } : n)) : items);

/** `page` with every outline path, all that puts a typed array in a document, as `each` answers it: its shapes', and the
 *  participants' of a sequence on it. */
function withPaths(page: DocumentPage, each: (outline: unknown) => unknown): DocumentPage {
  if (page.kind === 'plot') return page;
  if (page.kind === 'sequence') {
    const participants = outlined(page.data.participants, each);
    return participants === page.data.participants ? page : { ...page, data: { ...page.data, participants } };
  }
  const nodes = outlined(page.data.nodes, each);
  const embeds = page.embeds?.map((e) => (e.kind === 'sequence' ? { ...e, data: { ...e.data, participants: outlined(e.data.participants, each) } } : e));
  if (nodes === page.data.nodes && embeds === undefined) return page;
  return { ...page, data: { ...page.data, nodes }, ...(embeds !== undefined ? { embeds } : {}) };
}

/** An outline path as JSON holds it, a path again. A file saved before 2026-12-16 wrote its typed arrays as objects of their
 *  indexes. */
function readPath(outline: unknown): unknown {
  const path = reviveTypedArrays(outline) as Record<string, unknown>;
  if (path.kind !== 'polygon' || !isRecord(path.coords) || ArrayBuffer.isView(path.coords)) return path;
  const numbers = (v: unknown) => Object.values(v as object).map(Number);
  return { ...path, commands: Uint8Array.from(numbers(path.commands ?? {})), coords: Float32Array.from(numbers(path.coords)) };
}

/** The first id two pages share, or two nodes, edges, containers, lanes, or clusters anywhere in the document; `null` for none.
 *  A page may share an item's id, since a scene renames a page node whose id is taken. */
function repeatedId(pages: readonly Record<string, unknown>[], version: number, crossPageEdges: unknown): string | null {
  let seen = new Set<string>();
  let repeated: string | null = null;
  const take = (list: unknown): void => {
    if (!Array.isArray(list) || repeated !== null) return;
    for (const item of list) {
      const id = (item as { id?: unknown } | null | undefined)?.id;
      if (typeof id !== 'string') continue;
      const before = seen.size;
      // One lookup an id, where asking first would take two.
      if (seen.add(id).size === before) {
        repeated = id;
        return;
      }
    }
  };
  take(pages);
  seen = new Set();
  for (const page of pages) {
    if ((page.kind ?? 'graph') !== 'graph') continue;
    const d = page.data as Record<string, unknown>;
    for (const list of [d.nodes, d.edges, d.containers, d[version < 2 ? 'groups' : 'clusters']]) take(list);
    for (const c of Array.isArray(d.containers) ? d.containers : []) if (isRecord(c)) take(c.lanes);
    take(page.embeds);
  }
  take(crossPageEdges);
  return repeated;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isEdge = (value: unknown): boolean => isRecord(value) && typeof value.from === 'string' && typeof value.to === 'string';

const hasId = (value: unknown): boolean => isRecord(value) && typeof value.id === 'string';

/** `record` with `from` renamed to `to`, or `record` itself when it has no `from`. */
function renamed(record: Record<string, unknown>, from: string, to: string): Record<string, unknown> {
  if (!Object.hasOwn(record, from)) return record;
  const { [from]: value, ...rest } = record;
  return { ...rest, [to]: value };
}

/** A version 1 graph page in version 2's names. */
function upgradeV1Page(page: DocumentPage): DocumentPage {
  const p = page as unknown as Record<string, unknown>;
  let out = isRecord(p.data) ? { ...p, data: renamed(p.data, 'groups', 'clusters') } : p;
  const layout = p.layout;
  if (isRecord(layout) && isRecord(layout.options) && isRecord(layout.options.grid)) {
    const grid = renamed(layout.options.grid, 'groupColumns', 'clusterColumns');
    out = { ...out, layout: { ...layout, options: { ...layout.options, grid } } };
  }
  return out as unknown as DocumentPage;
}

/** Version 2's cross-page edges, whose points are in the world, measured from their `from` end's page as version 3's
 *  are. The world is the one a version 2 reader drew them in: the pages placed by `layoutPages`. */
function upgradeV2CrossPageEdges(pages: readonly DocumentPage[], edges: readonly DataEdge[]): DataEdge[] {
  const placed = layoutPages(pages.map(({ id, width, height }) => ({ id, width, height })));
  const placeOf = new Map(pages.flatMap((p, i) => (p.kind === 'graph' ? itemIdsOf(p.data).map((id) => [id, placed[i]!] as const) : [])));
  return edges.map((e) => {
    const at = placeOf.get(e.from);
    return at === undefined ? e : shiftEdge(e, { x: -at.x, y: -at.y });
  });
}

function write(doc: DiagramDocument): ExportResult {
  const json: DiagramJson = { format: FORMAT, version: VERSION, ...doc, pages: doc.pages.map((p) => withPaths(p, tagTypedArrays)) };
  return { text: `${JSON.stringify(json, null, 2)}\n`, warnings: [] };
}

/** A diagram document as JSON, every page in one file, recognized by its `format` field. */
export const DIAGRAM_JSON: DiagramFormat = {
  id: FORMAT,
  name: 'Diagram JSON',
  extensions: ['.diagram.json'],
  detect: (text) => isDiagramJson(parsed(text)),
  read,
  write,
  kinds: KINDS,
};
