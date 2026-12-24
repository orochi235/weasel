/**
 * A menu's rows are shown and enabled as `prefStatusAt` answers for their paths, over random schemas nesting objects,
 * sections, lists, maps, and unions whose conditions read a switch anywhere in them, and nothing in a readout is enabled.
 */
import { expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { MenuEntry } from '@weasel-js/menu';
import {
  pref, prefConditionHolds, prefOwnerAt, prefStatusAt, type PrefCondition, type PrefConditionJudge, type PrefGroup,
} from '@weasel-js/prefs-schema';
import { runs, tally, timeoutFor } from '../pbt.fixture';
import { resolveSchemaMenu } from './resolveMenu';

interface Node { kind?: string; enableIf?: PrefCondition; showIf?: PrefCondition; readout?: boolean; [k: string]: unknown }

const COMPOUND = ['object', 'list', 'map', 'union'];

/** A schema and the values it holds, each choice taken from `seq` in turn. */
function build(seq: readonly number[]) {
  let at = 0;
  let count = 0;
  const pick = (n: number): number => seq[at++ % seq.length]! % n;
  const tests: PrefCondition[] = [];
  const nodes: Node[] = [];
  /** Every value row by its path, and whether a readout holds it. */
  const rows = new Map<string, boolean>();
  const lists = new Map<string, boolean>();

  const members = (path: string, depth: number, fixed: boolean, sections: boolean) => {
    const children: Record<string, Node> = {};
    const value: Record<string, unknown> = {};
    for (let i = 0, n = 1 + pick(3); i < n; i++) {
      const key = `f${count++}`;
      if (sections && depth > 0 && pick(4) === 0) {
        const inner = members(path, depth - 1, fixed, true);
        const section = pref.section('S', inner.children as never) as unknown as Node;
        nodes.push(section);
        children[key] = section;
        Object.assign(value, inner.value);
        continue;
      }
      const [leaf, held] = made(path === '' ? key : `${path}.${key}`, depth, fixed);
      children[key] = leaf;
      value[key] = held;
    }
    return { children, value };
  };

  const made = (path: string, depth: number, fixed: boolean): [Node, unknown] => {
    const kind = depth === 0 ? 'boolean' : ['boolean', ...COMPOUND][pick(5)]!;
    const node: Node = { kind, name: 'N', description: '', default: undefined };
    nodes.push(node);
    if (kind === 'boolean') {
      const on = pick(2) === 0;
      rows.set(path, fixed);
      tests.push({ path, is: true });
      return [node, on];
    }
    if (pick(8) === 0) node.readout = true;
    const inside = fixed || node.readout === true;
    if (kind === 'object') {
      const { children, value } = members(path, depth - 1, inside, true);
      node.children = children;
      return [node, value];
    }
    if (kind === 'union') {
      const { children, value } = members(path, depth - 1, inside, true);
      const variant: Node = { kind: 'object', name: 'V', description: '', default: {}, children };
      nodes.push(variant);
      tests.push({ path: `${path}.type`, is: 'v' }, { path: `${path}.type`, is: 'w' });
      return [Object.assign(node, { tag: 'type', variants: { v: variant, w: { ...variant, children: {} } } }), { type: 'v', ...value }];
    }
    lists.set(path, inside);
    const key = kind === 'list' ? '0' : 'k';
    const [item, held] = made(`${path}.${key}`, depth - 1, inside);
    node.item = item;
    return [node, kind === 'list' ? [held] : { [key]: held }];
  };

  const { children, value } = members('', 3, false, false);
  for (const node of nodes) {
    if (tests.length && pick(3) === 0) node.enableIf = tests[pick(tests.length)]!;
    if (tests.length && pick(10) === 0) node.showIf = tests[pick(tests.length)]!;
  }
  const root: Node = { name: '', children };
  if (tests.length && pick(3) === 0) root.enableIf = tests[pick(tests.length)]!;
  return { schema: root as unknown as PrefGroup, value, rows, lists };
}

const read = (value: unknown, path: string): unknown => path.split('.').reduce<unknown>(
  (cur, seg) => (cur !== null && typeof cur === 'object' ? new Map(Object.entries(cur)).get(seg) : undefined), value);

it('shows and enables each row as the schema answers for its path', async () => {
  const t = tally();
  await fc.assert(fc.property(fc.array(fc.nat(839), { minLength: 80, maxLength: 80 }), (seq) => {
    const { schema, value, rows, lists } = build(seq);
    const values = (path: string) => read(value, path);
    const holds: PrefConditionJudge = (condition) => prefConditionHolds(condition, values);
    const drawn = new Map<string, boolean>();
    const walk = (es: readonly MenuEntry[]): void => {
      for (const e of es) {
        if (e.kind === 'separator') continue;
        if (e.kind === 'submenu') walk(e.entries);
        drawn.set(e.key, e.disabled !== true);
      }
    };
    walk(resolveSchemaMenu(schema, { actions: () => [], depsFor: () => undefined, trigger: () => true, values, onChange: () => {} }));
    for (const [path, readout] of rows) {
      const status = prefStatusAt(schema, path, holds);
      const label = `${path} of ${JSON.stringify(schema)} holding ${JSON.stringify(value)}`;
      expect(drawn.has(path), label).toBe(status.shown);
      if (!status.shown) continue;
      expect(drawn.get(path), label).toBe(status.enabled && !readout);
      t.hit(status.enabled ? 'enabled' : 'disabled');
    }
    for (const [path, readout] of lists) {
      const add = drawn.get(`${path}/+`);
      if (add === undefined) continue;
      const { status, switchOf } = prefOwnerAt(schema, path, holds);
      expect(add, `${path}/+ of ${JSON.stringify(schema)}`).toBe(status.enabled && switchOf === undefined && !readout);
      if (status.enabled && switchOf !== undefined) t.hit('on the way to a switch');
    }
  }), runs(600));
  for (const each of ['enabled', 'disabled', 'on the way to a switch']) t.expectHit(each);
}, timeoutFor(600, 2));
