import { prefLeafLacks, type PrefCondition, type PrefEnum, type PrefGroup, type PrefList, type PrefMap, type PrefSection } from '../index';
import { testRowOf, type TestRow } from './conditionGroups';
import { conditionLeaves, conditionLeafOf, type ConditionLeaf } from './conditionLeaves';
import { clausesOf, COMPARISON_LABEL, operatorOf, printOperators } from './conditionRows';

/** One box of a {@link ConditionFlow}: a test, or where the flow starts and ends. */
export interface ConditionFlowNode {
  id: string;
  /** The pref a test reads, then each comparison it makes of it. */
  lines: readonly string[];
  outline?: 'stadium';
}

/** A path from one box, or one cluster, to the next. */
export interface ConditionFlowEdge {
  from: string;
  to: string;
}

/** A `not`: the boxes it wraps, entered at its `open:` box and passed only where no path through them reaches their end. */
export interface ConditionFlowCluster {
  id: string;
  members: readonly string[];
  label: string;
}

/** A condition as boxes and the paths between them, in the shape `diagramScene` (`@weasel-js/diagram`) takes. */
export interface ConditionFlow {
  nodes: ConditionFlowNode[];
  edges: ConditionFlowEdge[];
  clusters: ConditionFlowCluster[];
}

/** How {@link prefConditionFlow} names what it draws. */
export interface ConditionFlowOptions {
  /** The schema `schema` is drawn over, whose prefs a test may read. */
  over?: PrefGroup | PrefSection;
  /** The list or map whose entry the condition's node is drawn in. */
  entryOf?: PrefList | PrefMap;
  /** The value path of the group the condition's node is declared in, empty at the root, whose prefs a test read
   *  from its group (`from: 'group'`) names. */
  group?: string;
  /** What the flow's last box says, which is what the condition decides. Default `holds`. */
  holds?: string;
}

/** The id of a flow's first box, which every path starts from. */
export const CONDITION_FLOW_START = 'start';
/** The id of a flow's last box, which a path reaches where the condition holds. */
export const CONDITION_FLOW_END = 'end';

/** A test's box: the pref by its name, and each comparison in the words a row's controls show. */
function testLines({ test, negated }: TestRow, found: ConditionLeaf | undefined): string[] | undefined {
  const where = test.from === 'item' ? 'this entry: ' : test.from === 'group' ? 'this group: ' : '';
  if (!found) return negated ? undefined : [`${where}${test.path}`, printOperators(test)];
  const clauses = clausesOf({ test, negated }, found.leaf);
  if (!clauses) return negated ? undefined : [`${where}${found.leaf.name || test.path}`, printOperators(test)];
  const label = (value: unknown): string =>
    (found.leaf.kind === 'enum' && prefLeafLacks(found.leaf) === undefined ? (found.leaf as PrefEnum).options.find((o) => o.value === value)?.label : undefined) ?? String(value);
  const words = clauses.map((comparison) => {
    const op = operatorOf(comparison);
    if (op === undefined) return COMPARISON_LABEL[comparison];
    const held = test[op];
    return `${COMPARISON_LABEL[comparison]} ${Array.isArray(held) ? held.map(label).join(', ') : label(held)}`;
  });
  return [`${where}${found.leaf.name || test.path}`, ...words];
}

/**
 * `condition` as a flow from a first box to a last: the condition holds where a path runs between them through
 * tests that hold. The parts of an `all` stand in a line, each after the one before, and stop at a part nothing
 * leaves, since what follows it is never reached; the parts of an `any` stand side by side, any one of them a way
 * through. A `not` is a cluster round what it wraps, entered at an `enter` box inside it and passed where no path
 * gets from there through it, but for the ones a single comparison says: is not set, and is none of. A route through
 * it that meets no test is an `always` box in the cluster, and a `not` whose inside cannot fail is left by nothing.
 * An `all` of nothing is the bare path and an `any` of nothing a box nothing leaves, as each evaluates.
 */
export function prefConditionFlow(condition: PrefCondition | undefined, schema: PrefGroup | PrefSection, opts: ConditionFlowOptions = {}): ConditionFlow {
  const leaves = conditionLeaves(schema, opts.entryOf, opts.over, opts.group);
  const flow: ConditionFlow = { nodes: [{ id: CONDITION_FLOW_START, lines: ['start'], outline: 'stadium' }], edges: [], clusters: [] };
  const joined = new Set<string>();
  const join = (from: Iterable<string>, to: string): void => {
    for (const id of from) {
      const key = JSON.stringify([id, to]);
      if (joined.has(key)) continue;
      joined.add(key);
      flow.edges.push({ from: id, to });
    }
  };
  const box = (id: string, lines: readonly string[], entries: Iterable<string>): string => {
    flow.nodes.push({ id, lines });
    join(entries, id);
    return id;
  };

  /**
   * Draws `part` after `entries`, and says what a path leaves it by, once each and none where it cannot pass, which
   * of its boxes stand outside any cluster it made, and whether it can fail.
   */
  const draw = (part: PrefCondition, entries: ReadonlySet<string>, at: string): { exits: Set<string>; made: string[]; fails: boolean } => {
    const row = testRowOf(part);
    const lines = row && testLines(row, conditionLeafOf(leaves, row.test));
    if (lines) {
      const id = box(`test:${at}`, lines, entries);
      return { exits: new Set([id]), made: [id], fails: true };
    }
    if (part.not !== undefined) {
      // Entered at a box of its own, so the routes in keep their shape, one that meets no test included.
      const opening = `open:${at}`;
      const inner = draw(part.not, new Set([opening]), `${at}.not`);
      // Nothing inside to pass or fail: the not of what always holds is a dead end.
      if (inner.made.length === 0) return { exits: new Set(), made: [box(`never:${at}`, ['never'], entries)], fails: true };
      flow.nodes.push({ id: opening, lines: ['enter'], outline: 'stadium' });
      // A route that meets no test is a box of its own, which always passes.
      const always = inner.exits.has(opening) ? [box(`always:${at}`, ['always'], [opening])] : [];
      const id = `not:${at}`;
      flow.clusters.push({ id, members: [opening, ...inner.made, ...always], label: 'not' });
      join(entries, id);
      return { exits: new Set(inner.fails ? [id] : []), made: [id], fails: inner.exits.size > 0 };
    }
    if (part.all !== undefined) {
      let exits = new Set(entries);
      const made: string[] = [];
      let fails = false;
      for (const [i, each] of part.all.entries()) {
        // A part nothing leaves ends the line: what follows it is never reached.
        if (exits.size === 0) break;
        const drawn = draw(each, exits, `${at}.${i}`);
        exits = drawn.exits;
        made.push(...drawn.made);
        fails ||= drawn.fails;
      }
      return { exits, made, fails };
    }
    // A test is drawn above, so what is left is an `any`.
    const { any } = part as { any: readonly PrefCondition[] };
    if (any.length === 0) return { exits: new Set(), made: [box(`never:${at}`, ['never'], entries)], fails: true };
    const drawn = any.map((each, i) => draw(each, entries, `${at}.${i}`));
    return { exits: new Set(drawn.flatMap((d) => [...d.exits])), made: drawn.flatMap((d) => d.made), fails: drawn.every((d) => d.fails) };
  };

  const { exits } = condition === undefined ? { exits: [CONDITION_FLOW_START] } : draw(condition, new Set([CONDITION_FLOW_START]), '0');
  flow.nodes.push({ id: CONDITION_FLOW_END, lines: [opts.holds ?? 'holds'], outline: 'stadium' });
  join(exits, CONDITION_FLOW_END);
  return flow;
}
