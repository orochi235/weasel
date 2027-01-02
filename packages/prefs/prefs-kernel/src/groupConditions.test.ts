import { describe, expect, it } from 'vitest';
import { pref } from './build';
import { prefConditionInGroup } from './condition';
import { resolvePrefGroupConditions } from './groupConditions';
import type { PrefGroup, PrefSection } from './groups';
import { prefValueAt } from './helpers';
import type { PrefObject } from './schema';
import { applyPrefConditions, prefJudge, prefReader, prefStatusAt } from './status';

/** A feature's settings, its axis gated on its own switch, written with no knowledge of where it is mounted. */
const feature = pref.group('Feature', {
  on: pref.boolean('On', false),
  axis: pref.enum('Axis', 'x', ['x', 'y'], { enableIf: { from: 'group', path: 'on' } }),
});

const app: PrefGroup = pref.group('App', {
  view: pref.group('View', { feature, on: pref.boolean('View on', true) }),
});

const judge = (schema: PrefGroup, values: unknown) => prefJudge(schema, prefReader(schema, values));

describe('prefConditionInGroup', () => {
  it('reads a group test under the group, and leaves the rest as they were', () => {
    expect(prefConditionInGroup({ from: 'group', path: 'on', is: true }, 'view.feature')).toEqual({ path: 'view.feature.on', is: true });
    expect(prefConditionInGroup({ from: 'group', path: 'on' }, '')).toEqual({ path: 'on' });
    const rooted = { path: 'view.on' };
    expect(prefConditionInGroup(rooted, 'view.feature')).toBe(rooted);
    const inEntry = { from: 'item' as const, path: 'mode' };
    expect(prefConditionInGroup({ any: [inEntry, { not: { from: 'group', path: 'on' } }] }, 'g')).toEqual({ any: [inEntry, { not: { path: 'g.on' } }] });
  });
});

describe('resolvePrefGroupConditions', () => {
  it('reads a test from the group its node is declared in, wherever the group is mounted', () => {
    const resolved = resolvePrefGroupConditions(app);
    const axis = prefValueAt(resolved, 'children.view.children.feature.children.axis') as { enableIf: unknown };
    expect(axis.enableIf).toEqual({ path: 'view.feature.on' });
  });

  it('hands back the same object for the same schema, and the schema itself with nothing to resolve', () => {
    expect(resolvePrefGroupConditions(app)).toBe(resolvePrefGroupConditions(app));
    const plain = pref.group('Plain', { a: pref.boolean('A', false, { enableIf: { path: 'b' } }), b: pref.boolean('B', true) });
    expect(resolvePrefGroupConditions(plain)).toBe(plain);
  });

  it("reads an object leaf's fields and a list's item in the group that holds the leaf", () => {
    const schema = {
      name: '',
      children: {
        g: {
          name: '',
          children: {
            on: { kind: 'boolean', name: 'On', description: '', default: false },
            box: { kind: 'object', name: 'Box', description: '', default: {}, children: {
              w: { kind: 'number', name: 'W', description: '', default: 0, enableIf: { from: 'group', path: 'on' } },
            } },
            rows: { kind: 'list', name: 'Rows', description: '', default: [], item: {
              kind: 'number', name: 'Row', description: '', default: 0, showIf: { from: 'group', path: 'on' },
            } },
          },
        },
      },
    } as unknown as PrefGroup;
    const resolved = resolvePrefGroupConditions(schema);
    expect(prefValueAt(resolved, 'children.g.children.box.children.w.enableIf')).toEqual({ path: 'g.on' });
    expect(prefValueAt(resolved, 'children.g.children.rows.item.showIf')).toEqual({ path: 'g.on' });
  });
});

describe('status with group tests', () => {
  it('disables the axis while its own group is off, not while a root leaf of the same name is', () => {
    const offHere = { view: { on: true, feature: { on: false } } };
    const onHere = { view: { on: false, feature: { on: true } } };
    expect(prefStatusAt(app, 'view.feature.axis', judge(app, offHere)).enabled).toBe(false);
    expect(prefStatusAt(app, 'view.feature.axis', judge(app, onHere)).enabled).toBe(true);
    expect(applyPrefConditions(app, judge(app, offHere)).disabled.has('view.feature.axis')).toBe(true);
    expect(applyPrefConditions(app, judge(app, onHere)).disabled.has('view.feature.axis')).toBe(false);
  });
});

describe("a group's own group tests", () => {
  const switched = pref.group('Feature', { on: pref.boolean('On', false), axis: pref.enum('Axis', 'x', ['x', 'y']) }, {
    enableIf: { from: 'group', path: 'on' },
  });
  const mounted: PrefGroup = pref.group('App', { view: pref.group('View', { feature: switched, on: pref.boolean('View on', true) }) });

  it('reads them from the group itself, so its own switch works wherever it is mounted', () => {
    const resolved = resolvePrefGroupConditions(mounted);
    expect(prefValueAt(resolved, 'children.view.children.feature.enableIf')).toEqual({ path: 'view.feature.on' });
    const off = { view: { on: true, feature: { on: false } } };
    expect(prefStatusAt(mounted, 'view.feature.axis', judge(mounted, off)).enabled).toBe(false);
    expect(prefStatusAt(mounted, 'view.feature.on', judge(mounted, off)).enabled).toBe(true);
  });
});

describe('applyPrefConditions over a schema with group tests', () => {
  it('hands back the resolved schema itself when every node is shown', () => {
    const on = { view: { on: true, feature: { on: true } } };
    expect(applyPrefConditions(app, judge(app, on)).shown).toBe(resolvePrefGroupConditions(app));
  });
});

describe('resolvePrefGroupConditions and an app-defined leaf', () => {
  it('leaves fields the leaf’s kind gives no schema meaning as the app wrote them', () => {
    const variants = { compact: { showIf: { from: 'group', path: 'enabled' } } };
    const custom = { kind: 'gauge', name: 'Gauge', description: '', default: 0, variants, activeIf: { from: 'group', path: 'enabled' }, children: { a: { enableIf: { from: 'group', path: 'enabled' } } } };
    const schema = { name: '', children: { view: { name: '', children: { enabled: pref.boolean('On', true), custom } } } } as unknown as PrefGroup;
    expect(resolvePrefGroupConditions(schema)).toBe(schema);
  });
});

describe('resolvePrefGroupConditions and a section that keeps a group\'s children', () => {
  const inGroup = { from: 'group' as const, path: 'enabled' };
  const members = { enabled: pref.boolean('On', true), detail: pref.number('Detail', 1, { enableIf: inGroup }) };
  const section = { name: 'S', showIf: inGroup, members, children: { stale: pref.boolean('Stale', true, { enableIf: inGroup }) } };

  it('walks its members, and reads its own tests from the group holding it', () => {
    const root = resolvePrefGroupConditions(section as PrefSection);
    expect(prefValueAt(root, 'members.detail.enableIf')).toEqual({ path: 'enabled' });
    expect(prefValueAt(root, 'children')).toBe(section.children);

    const shape = { kind: 'object', name: 'Shape', description: '', default: {}, children: { look: section } } as PrefObject;
    const nested = resolvePrefGroupConditions(pref.group('App', { view: pref.group('View', { shape }) }) as PrefGroup);
    const look = 'children.view.children.shape.children.look';
    expect(prefValueAt(nested, `${look}.showIf`)).toEqual({ path: 'view.enabled' });
    expect(prefValueAt(nested, `${look}.members.detail.enableIf`)).toEqual({ path: 'view.enabled' });
    expect(prefValueAt(nested, `${look}.children`)).toBe(section.children);
  });
});
