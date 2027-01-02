/** Every field of a graph page and its items as Diagram JSON holds them, which is all of them, and the check for a field
 *  in a file that is none of these. */
import type { Coverage, Warnings } from '@weasel-js/registry';
import type { DocumentPage, EmbedBase, GraphPage, PageEmbed } from './document';
import type { GraphCoverage } from './graphWrite';
import { JSON_PLOTS, JSON_SEQUENCE, checkPlotFields, type CheckerOf } from './jsonPlotFields';

const NODE_STYLE = { fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept', header: 'kept', headerText: 'kept' } as const;

/** The Diagram JSON writer's tables, which say that it keeps everything. `jsonFields.test.ts` holds it to that. */
export const JSON_COVERAGE: GraphCoverage = {
  page: {
    id: 'kept', name: 'kept', width: 'kept', height: 'kept', data: 'kept', direction: 'kept', layout: 'kept', notation: 'kept', type: 'kept', embeds: 'kept',
  },
  node: {
    id: 'kept', lines: 'kept', rows: 'kept', outline: 'kept', ports: 'kept', portLabels: 'kept', pinned: 'kept', at: 'kept', width: 'kept', height: 'kept',
    padding: 'kept', gap: 'kept', verticalAlign: 'kept', collapsed: 'kept', marks: 'kept', style: 'kept', colors: 'kept',
  },
  nodeColors: NODE_STYLE,
  rows: {
    header: { text: 'kept', style: 'kept', id: 'kept', pad: 'kept', aside: 'kept' },
    label: { text: 'kept', style: 'kept', id: 'kept' },
    field: { label: 'kept', value: 'kept', style: 'kept', id: 'kept', room: 'kept' },
    ports: { left: 'kept', right: 'kept', height: 'kept' },
    slot: { height: 'kept', width: 'kept', id: 'kept', image: 'kept' },
    divider: { inset: 'kept' },
  },
  edge: {
    id: 'kept', from: 'kept', to: 'kept', fromPort: 'kept', toPort: 'kept', label: 'kept', endLabels: 'kept', endLabelPlacements: 'kept', labelPlacement: 'kept', router: 'kept',
    waypoints: 'kept', routed: 'kept', routedPorts: 'kept', style: 'kept', colors: 'kept',
  },
  edgeStyle: { stroke: 'kept', width: 'kept', dash: 'kept', markerStart: 'kept', markerEnd: 'kept', label: 'kept', trim: 'kept' },
  container: {
    id: 'kept', role: 'kept', label: 'kept', members: 'kept', lanes: 'kept', reorder: 'kept', axis: 'kept', box: 'kept', laidOut: 'kept', pinned: 'kept',
    style: 'kept', colors: 'kept',
  },
  lane: { id: 'kept', label: 'kept', size: 'kept', laidOut: 'kept', members: 'kept', colors: 'kept' },
  cluster: { id: 'kept', members: 'kept', label: 'kept', rows: 'kept', padding: 'kept', reorder: 'kept' },
  regionColors: NODE_STYLE,
};

/** A chart or sequence among a page's shapes, whose own fields are its page's too. */
const EMBED: Coverage<EmbedBase & Pick<PageEmbed, 'data'>> = { id: 'kept', box: 'kept', container: 'kept', rotation: 'kept', transform: 'kept', data: 'kept' };

const UNKNOWN = 'Diagram JSON fields a diagram does not have were ignored';

const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const listOf = (v: unknown): readonly unknown[] => (Array.isArray(v) ? v : []);

/** A key some item has had after the ones before it, and the keys that have come next: `next`, and then each `other` of it. */
interface SeenKey { readonly key: string; next: SeenKey | null; other: SeenKey | null }

/** A function naming to `warnings` each field of an item that `table` does not have, but `also`. A file writes most items of a kind
 *  with the same keys in the same order, less those an item does not set, so each is followed along the orders seen before it, and
 *  only a key new to its place is looked up. */
function fieldChecker(warnings: Warnings, table: object, also?: string): (item: object) => void {
  const start: SeenKey = { key: '', next: null, other: null };
  return (item) => {
    let at = start;
    for (const key in item) {
      let seen = at.next;
      while (seen !== null && seen.key !== key) seen = seen.other;
      if (seen === null) {
        if (!Object.hasOwn(table, key) && key !== also) warnings.list(UNKNOWN, key);
        at.next = seen = { key, next: null, other: at.next };
      }
      at = seen;
    }
  };
}

/** {@link fieldChecker}, one for each table it is asked for. */
export function checkerOf(warnings: Warnings): CheckerOf {
  const checkers = new Map<object, (item: object) => void>();
  return (table) => {
    let check = checkers.get(table);
    if (check === undefined) checkers.set(table, check = fieldChecker(warnings, table, 'kind'));
    return check;
  };
}

/** Checks each field of a chart's `page`, and those of a sequence's beside its data, which `sequenceDataProblem` has checked. Answers
 *  whether a number in it that a chart or sequence can do without is `null`, which the reader has still to make one. */
export function checkDataPageFields(page: Exclude<DocumentPage, GraphPage>, of: CheckerOf): boolean {
  of(page.kind === 'plot' ? JSON_PLOTS.page : JSON_SEQUENCE.page)(page as unknown as Readonly<Record<string, unknown>>);
  return nullsIn(page, of);
}

const nullsIn = (item: Pick<PageEmbed, 'kind' | 'data'>, of: CheckerOf): boolean =>
  (item.kind === 'plot' ? checkPlotFields(item.data, of) : (item.data as { autonumber?: unknown }).autonumber === null);

/** Names to `warnings` each field of `page` and its items that a diagram does not have. Nothing in `page` is trusted to be
 *  of its type. Answers whether any node is outlined by a path, and whether a number of a chart or sequence among its shapes is
 *  `null`, which the reader has still to make ones. */
export function checkFields(page: GraphPage, warnings: Warnings, of: CheckerOf): { paths: boolean; nulls: boolean } {
  const checker = (table: object, also?: string) => fieldChecker(warnings, table, also);
  const { rows } = JSON_COVERAGE;
  const rowChecks = Object.fromEntries(Object.entries(rows).map(([kind, table]) => [kind, checker(table, 'kind')]));
  const checkRows = (list: unknown) => {
    for (const row of listOf(list)) {
      if (!isRecord(row)) continue;
      const kind = String(row.kind);
      if (Object.hasOwn(rowChecks, kind)) rowChecks[kind]!(row);
      else warnings.list('Rows of kinds a diagram does not have were ignored', kind);
    }
  };
  checker(JSON_COVERAGE.page, 'kind')(page);
  const data = page.data as unknown as Record<string, unknown>;
  const each = (list: unknown, checks: (item: Record<string, unknown>) => void) => {
    for (const item of listOf(list)) checks(item as Record<string, unknown>);
  };
  const [node, colors, edge, edgeStyle] = [checker(JSON_COVERAGE.node), checker(NODE_STYLE), checker(JSON_COVERAGE.edge), checker(JSON_COVERAGE.edgeStyle)];
  const [container, lane, cluster] = [checker(JSON_COVERAGE.container), checker(JSON_COVERAGE.lane), checker(JSON_COVERAGE.cluster)];
  let paths = false;
  each(data.nodes, (n) => {
    node(n);
    if (typeof n.outline === 'object') paths = true;
    if (isRecord(n.colors)) colors(n.colors);
    if (n.rows !== undefined) checkRows(n.rows);
  });
  each(data.edges, (e) => {
    edge(e);
    if (isRecord(e.colors)) edgeStyle(e.colors);
  });
  each(data.containers, (c) => {
    container(c);
    if (isRecord(c.colors)) colors(c.colors);
    each(c.lanes, (l) => {
      lane(l);
      if (isRecord(l.colors)) colors(l.colors);
    });
  });
  each(data.clusters, (g) => {
    // A version 1 page's go by another name, so nothing has held these to being a list of items.
    if (!isRecord(g)) return;
    cluster(g);
    checkRows(g.rows);
  });
  let nulls = false;
  if (page.embeds !== undefined) {
    for (const e of page.embeds) {
      of(EMBED)(e as unknown as Readonly<Record<string, unknown>>);
      if (nullsIn(e, of)) nulls = true;
    }
  }
  return { paths, nulls };
}
