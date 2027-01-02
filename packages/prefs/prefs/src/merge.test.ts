import { describe, expect, it } from 'vitest';
import { pref, prefLeaves } from '@weasel-js/prefs-schema';
import { mergePrefGroups } from './merge';

const ui = pref.group('Components', {
  tree: pref.group('Tree', { typeaheadMs: pref.number('Typeahead', 500) }),
  targets: pref.group('Targets', { curveHitPx: pref.number('Curve hit', 8) }, { as: 'section' }),
});
const core = pref.group('Canvas', {
  targets: pref.group('Hit targets', { handlePx: pref.number('Handle', 8) }),
  view: pref.group('View', { animationMs: pref.number('Animation', 250) }),
});

describe('mergePrefGroups', () => {
  it('holds every leaf of every group, merging groups that share a key', () => {
    const merged = mergePrefGroups('Kit', ui, core);
    expect(merged.name).toBe('Kit');
    expect([...prefLeaves(merged).keys()]).toEqual(['tree.typeaheadMs', 'targets.curveHitPx', 'targets.handlePx', 'view.animationMs']);
  });

  it("keeps the first group's own fields where two merge", () => {
    const targets = mergePrefGroups('Kit', ui, core).children.targets;
    expect(targets).toMatchObject({ name: 'Targets', as: 'section' });
  });

  it('throws on a leaf meeting anything at the same path', () => {
    const clash = pref.group('X', { tree: pref.group('Tree', { typeaheadMs: pref.number('Again', 1) }) });
    expect(() => mergePrefGroups('Kit', ui, clash)).toThrow('"tree.typeaheadMs"');
  });

  it('merges a leaf at a key every object inherits', () => {
    const odd = pref.group('Odd', { constructor: pref.number('C', 1), toString: pref.group('T', { a: pref.number('A', 2) }) });
    const merged = mergePrefGroups('Kit', odd);
    expect([...prefLeaves(merged).keys()]).toEqual(['constructor', 'toString.a']);
  });

  it('leaves its inputs as they were', () => {
    mergePrefGroups('Kit', ui, core);
    expect(Object.keys(ui.children.targets.children)).toEqual(['curveHitPx']);
  });

  it('admits every selector any of the groups admits', () => {
    const a = { ...pref.group('A', { x: pref.number('X', 1) }), admits: ['doc.layout'] };
    const b = { ...pref.group('B', { y: pref.number('Y', 2) }), admits: ['doc.layout', 'doc.page'] };
    expect(mergePrefGroups('Kit', a, b).admits).toEqual(['doc.layout', 'doc.page']);
    expect(mergePrefGroups('Kit', ui, core)).not.toHaveProperty('admits');
  });
});

it('refuses a leaf at a path another group admits as a selector', () => {
  const first = { ...ui, admits: ['view.animationMs'] };
  expect(() => mergePrefGroups('Kit', first, core)).toThrow('"view.animationMs"');
});
