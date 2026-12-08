import { describe, expect, it } from 'vitest';
import { checkPrefConditions, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { conditionGroupAt, conditionProblems } from './conditionMarks';
import { rebaseValuePaths } from './valuePaths';
import { moveNodes, nodeAt } from './schemaEdit';

const flag = (name: string, more: object = {}): PrefLeaf => ({ kind: 'boolean', name, description: '', default: false, ...more });

const feature: PrefGroup = { name: 'Feature', children: { on: flag('On'), axis: flag('Axis', { enableIf: { from: 'group', path: 'on' } }) } };
const ROOT: PrefGroup = { name: 'Root', children: { on: flag('Root on'), view: { name: 'View', children: { feature } } } };

const axisOf = (root: PrefGroup): PrefLeaf =>
  ((root.children.view as PrefGroup).children.feature as PrefGroup).children.axis as PrefLeaf;

describe('a test that reads from its group, as the schema is edited', () => {
  it('follows a renamed leaf of the same group', () => {
    const next = rebaseValuePaths(ROOT, [['view.feature.on', 'view.feature.enabled']]);
    expect(axisOf(next).enableIf).toEqual({ from: 'group', path: 'enabled' });
  });

  it('is left alone by a move of the group itself, or of a root leaf of the same name', () => {
    const moved = rebaseValuePaths(ROOT, [['view.feature', 'view.other']]);
    expect(axisOf(moved).enableIf).toEqual({ from: 'group', path: 'on' });
    const rooted = rebaseValuePaths(ROOT, [['on', 'off']]);
    expect(axisOf(rooted).enableIf).toEqual({ from: 'group', path: 'on' });
  });
});

describe('a test that reads from its group, moved along with the leaf it reads', () => {
  it('follows that leaf into a group that already held its key', () => {
    const root: PrefGroup = { name: 'Root', children: {
      g: { name: 'G', children: { on: flag('On'), axis: flag('Axis', { enableIf: { from: 'group', path: 'on' } }) } },
      h: { name: 'H', children: { on: flag('H on') } },
    } };
    const moved = moveNodes(root, ['g/on', 'g/axis'], { parentPath: 'h', index: 1 });
    expect(moved.paths).toEqual(['h/on2', 'h/axis']);
    expect((nodeAt(moved.root, 'h/axis') as PrefLeaf).enableIf).toEqual({ from: 'group', path: 'on2' });
  });
});

describe('checkPrefConditions with a group test', () => {
  it('finds the leaf in the group, and reports one missing there by the path it reads', () => {
    expect(checkPrefConditions(ROOT)).toEqual([]);
    const missing: PrefGroup = { name: 'Root', children: { feature: { name: 'F', children: { axis: flag('Axis', { enableIf: { from: 'group', path: 'gone' } }) } } } };
    expect(checkPrefConditions(missing).map((p) => [p.code, p.path])).toEqual([['no-leaf', 'feature.gone']]);
  });

  it('reports a malformed condition rather than failing to read the schema', () => {
    const bad = { name: 'Root', children: { a: flag('A', { showIf: 'bad' }) } } as unknown as PrefGroup;
    expect(checkPrefConditions(bad).map((p) => p.code)).toEqual(['malformed']);
  });
});

describe('the editor with a group test', () => {
  it('marks nothing wrong where the group holds the leaf, and marks a missing one by the path it reads', () => {
    expect(conditionProblems(ROOT).size).toBe(0);
    const missing: PrefGroup = { name: 'Root', children: { feature: { name: 'F', children: { axis: flag('Axis', { enableIf: { from: 'group', path: 'gone' } }) } } } };
    expect([...conditionProblems(missing)].map(([at, marks]) => [at, marks.map((m) => m.path)])).toEqual([['feature/axis', ['feature.gone']]]);
  });

  it('finds the group a node is declared in', () => {
    expect(conditionGroupAt(ROOT, 'view/feature/axis')).toBe('view.feature');
    expect(conditionGroupAt(ROOT, 'view/feature')).toBe('view.feature');
    expect(conditionGroupAt(ROOT, 'on')).toBe('');
    expect(conditionGroupAt(ROOT, null)).toBe('');
    expect(conditionGroupAt(ROOT, 'view/nothing')).toBeUndefined();
  });
});

describe("a group's own test that reads from its group", () => {
  const switched: PrefGroup = { name: 'Feature', enableIf: { from: 'group', path: 'on' }, children: { on: flag('On'), axis: flag('Axis') } };
  const root: PrefGroup = { name: 'Root', children: { view: { name: 'View', children: { feature: switched } } } };
  const featureOf = (r: PrefGroup) => (r.children.view as PrefGroup).children.feature as PrefGroup;

  it('reads the leaf in the group itself, for the check, the marks, and a rename', () => {
    expect(checkPrefConditions(root)).toEqual([]);
    expect(conditionProblems(root).size).toBe(0);
    const renamed = rebaseValuePaths(root, [['view.feature.on', 'view.feature.enabled']]);
    expect(featureOf(renamed).enableIf).toEqual({ from: 'group', path: 'enabled' });
  });
});

describe('a moved section whose own test reads from its group', () => {
  it('follows its member re-keyed where it lands', () => {
    const style = (children: object): PrefLeaf => ({ kind: 'object', name: 'Style', description: '', default: {}, children } as unknown as PrefLeaf);
    const root: PrefGroup = { name: 'R', children: {
      g: { name: 'G', children: { style: style({ s: { name: 'S', enableIf: { from: 'group', path: 'style.on' }, members: { on: flag('On') } } }) } },
      h: { name: 'H', children: { style: style({ on: flag('Other') }) } },
    } };
    const { root: next, paths } = moveNodes(root, ['g/style/s'], { parentPath: 'h/style', index: 1 });
    expect(Object.keys((nodeAt(next, paths[0]!) as { members: object }).members)).toEqual(['on2']);
    expect((nodeAt(next, paths[0]!) as { enableIf?: unknown }).enableIf).toEqual({ from: 'group', path: 'style.on2' });
  });
});
