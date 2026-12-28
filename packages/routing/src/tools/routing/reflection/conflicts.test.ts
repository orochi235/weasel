import { describe, it, expect, vi } from 'vitest';
import { conflictRoute, findConflicts, findScopedConflicts, formatConflict, reportRouteConflicts } from './conflicts';
import type { Tool } from '../../types';
import { activeModeOf, createModeRegistry, type ModeDefinition } from '@weasel-js/modes';
import { createModeShortcutsContribution } from '../../../contributions/modeShortcuts';
import { rulesExclusive } from '../../../eligibility';
import { hitPredicate } from '@weasel-js/gestures';

function tool(id: string, bindings: unknown[]): Tool {
  return { id, bindings } as unknown as Tool;
}

const clickRect = (actionId = 'x') => ({ spec: { kind: 'click', target: 'empty' }, actionId });

describe('findConflicts', () => {
  it('returns nothing for a single tool', () => {
    expect(findConflicts([tool('a', [clickRect()])])).toEqual([]);
  });

  it('flags two tools claiming the same tuple', () => {
    const c = findConflicts([tool('a', [clickRect()]), tool('b', [clickRect()])]);
    expect(c).toHaveLength(1);
    expect(c[0].ownerIds.sort()).toEqual(['a', 'b']);
    expect(c[0].gesture).toBe('click');
    expect(c[0].target).toBe('empty');
    expect(c[0].phase).toBe('any');
  });

  it('flags a three-way conflict', () => {
    const c = findConflicts([tool('a', [clickRect()]), tool('b', [clickRect()]), tool('c', [clickRect()])]);
    expect(c).toHaveLength(1);
    expect(c[0].ownerIds.sort()).toEqual(['a', 'b', 'c']);
  });

  it('does NOT flag two hover bindings, which both run on every move', () => {
    const hover = (actionId: string) => ({ spec: { kind: 'hover' }, actionId });
    expect(findConflicts([tool('a', [hover('x')]), tool('b', [hover('y')])])).toEqual([]);
  });

  it('does NOT flag different targets', () => {
    const a = tool('a', [{ spec: { kind: 'click', target: 'empty' }, actionId: 'x' }]);
    const b = tool('b', [{ spec: { kind: 'click', target: 'selected-body' }, actionId: 'y' }]);
    expect(findConflicts([a, b])).toEqual([]);
  });

  it('does NOT flag different modifier requirements on the same target', () => {
    const a = tool('a', [{ spec: { kind: 'click', target: 'empty', mods: { shift: true } }, actionId: 'x' }]);
    const b = tool('b', [{ spec: { kind: 'click', target: 'empty', mods: { alt: true } }, actionId: 'y' }]);
    expect(findConflicts([a, b])).toEqual([]);
  });

  it('flags an optional modifier against a spec that forbids it, where both take the bare press', () => {
    const key = (mods?: object) => ({ spec: { kind: 'key', key: 'ArrowLeft', ...(mods ? { mods } : {}) }, actionId: 'x' });
    const c = findConflicts([tool('a', [key({ shift: 'optional' })]), tool('b', [key()])]);
    expect(c).toHaveLength(1);
    expect(c[0].ownerIds).toEqual(['a', 'b']);
  });

  it('does NOT flag an optional modifier against a spec that requires it', () => {
    // On the shifted press both match, and the required one is more specific.
    const key = (mods: object) => ({ spec: { kind: 'key', key: 'ArrowLeft', mods }, actionId: 'x' });
    expect(findConflicts([tool('a', [key({ shift: 'optional' })]), tool('b', [key({ shift: true })])])).toEqual([]);
  });

  it('reports one conflict for two specs that tie in several modifier states', () => {
    const key = () => ({ spec: { kind: 'key', key: 'a', mods: { shift: 'optional', alt: 'optional' } }, actionId: 'x' });
    expect(findConflicts([tool('a', [key()]), tool('b', [key()])])).toHaveLength(1);
  });

  it('reports a tie between ambient entries once, however many passes see it', () => {
    const key = () => ({ spec: { kind: 'key', key: 'a', mods: { shift: 'optional' } }, actionId: 'x' });
    const ambient = [tool('a', [key(), key()]), tool('b', [key()])];
    const owners = findScopedConflicts({ registry: [], ambient }).map((c) => c.ownerIds.join(','));
    expect(owners).toEqual(['a,a,b']);
  });

  it('flags two multiTouch bindings on the same finger count', () => {
    const touch = (fingers: number) => ({ spec: { kind: 'multiTouch', fingers }, actionId: 'x' });
    const c = findConflicts([tool('a', [touch(2)]), tool('b', [touch(2)]), tool('c', [touch(3)])]);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ gesture: 'multiTouch', arg: '2', ownerIds: ['a', 'b'] });
    expect(formatConflict(c[0])).toContain('multiTouch(2)');
  });

  it('does NOT flag a broad binding alongside a narrow one', () => {
    // Specificity ordering resolves this cleanly, and the untargeted one is
    // usually the intended fallback.
    const a = tool('a', [{ spec: { kind: 'click' }, actionId: 'x' }]);
    const b = tool('b', [{ spec: { kind: 'click', target: 'empty' }, actionId: 'y' }]);
    expect(findConflicts([a, b])).toEqual([]);
  });

  it('does NOT flag a view-scoped binding against an unscoped one', () => {
    // Outside its views the scoped one is not live; inside them it names the
    // view and outranks the unscoped one. Either way nothing ties.
    const a = tool('a', [{ spec: { kind: 'drag' }, actionId: 'x', opts: { views: ['mini'] } }]);
    const b = tool('b', [{ spec: { kind: 'drag' }, actionId: 'y' }]);
    expect(findConflicts([a, b])).toEqual([]);
  });

  it('flags two bindings scoped to overlapping views, and not disjoint ones', () => {
    const a = tool('a', [{ spec: { kind: 'drag' }, actionId: 'x', opts: { views: ['mini', null] } }]);
    const b = tool('b', [{ spec: { kind: 'drag' }, actionId: 'y', opts: { views: [null] } }]);
    const c = tool('c', [{ spec: { kind: 'drag' }, actionId: 'z', opts: { views: ['pip'] } }]);
    const conflicts = findConflicts([a, b, c]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].ownerIds).toEqual(['a', 'b']);
  });

  it('separates conflicts by phase', () => {
    const a = tool('a', [{ spec: { kind: 'wheel', phase: 'engaged' }, actionId: 'x' }]);
    const b = tool('b', [{ spec: { kind: 'wheel', phase: 'engaged' }, actionId: 'y' }]);
    const c = tool('c', [{ spec: { kind: 'wheel' }, actionId: 'z' }]);
    const conflicts = findConflicts([a, b, c]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].phase).toBe('engaged');
  });

  it('flags a tool that binds the same tuple twice', () => {
    // Newly possible: bindings are an array, where phase tables were objects
    // whose duplicate keys collapsed.
    const c = findConflicts([tool('a', [clickRect('x'), clickRect('y')])]);
    expect(c).toHaveLength(1);
    expect(c[0].ownerIds).toEqual(['a', 'a']);
  });

  it('does NOT flag an any-phase binding against an initial-phase one', () => {
    // Regression: `phaseOf` used to collapse every non-'engaged' PhaseSpec to
    // 'initial', so these two bucketed together and reported a conflict that
    // isn't one — they fire in different phases.
    const a = tool('a', [{ spec: { kind: 'click', target: 'empty' }, actionId: 'x' }]);
    const b = tool('b', [{ spec: { kind: 'click', target: 'empty', phase: 'initial' }, actionId: 'y' }]);
    expect(findConflicts([a, b])).toEqual([]);
  });
});

describe('formatConflict', () => {
  it('names the tuple in route grammar and lists the declaring tools', () => {
    const a = tool('a', [{ spec: { kind: 'click', target: 'empty', mods: { shift: true } }, actionId: 'x' }]);
    const b = tool('b', [{ spec: { kind: 'click', target: 'empty', mods: { shift: true } }, actionId: 'y' }]);
    const [c] = findConflicts([a, b]);
    expect(formatConflict(c)).toBe('[*:*] click => empty +shift — declared by a, b');
  });

  it('spells the route alone, and without its modifiers when asked', () => {
    const a = tool('a', [{ spec: { kind: 'click', target: 'empty', mods: { shift: true } }, actionId: 'x' }]);
    const b = tool('b', [{ spec: { kind: 'click', target: 'empty', mods: { shift: true } }, actionId: 'y' }]);
    const [c] = findConflicts([a, b]);
    expect(conflictRoute(c)).toBe('[*:*] click => empty +shift');
    expect(conflictRoute(c, { modifiers: false })).toBe('[*:*] click => empty');
  });

  it('prints a phase-restricted conflict with its phase slot', () => {
    const a = tool('a', [{ spec: { kind: 'wheel', phase: 'engaged' }, actionId: 'x' }]);
    const b = tool('b', [{ spec: { kind: 'wheel', phase: 'engaged' }, actionId: 'y' }]);
    const [c] = findConflicts([a, b]);
    expect(formatConflict(c)).toBe('[engaged] wheel — declared by a, b');
  });

  it('prints a named channel\'s phase as it was written', () => {
    const pen = [{ channel: 'pen', phase: 'engaged' }];
    const a = tool('a', [{ spec: { kind: 'key', key: 'Enter', phase: pen }, actionId: 'x' }]);
    const b = tool('b', [{ spec: { kind: 'key', key: 'Enter', phase: pen }, actionId: 'y' }]);
    const [c] = findConflicts([a, b]);
    expect(formatConflict(c)).toBe('[pen:engaged] keyDown(Enter) — declared by a, b');
  });

  it('prints an any-channel phase as it was written', () => {
    const any = [{ channel: '*', phase: 'engaged' }];
    const a = tool('a', [{ spec: { kind: 'key', key: 'Enter', phase: any }, actionId: 'x' }]);
    const b = tool('b', [{ spec: { kind: 'key', key: 'Enter', phase: any }, actionId: 'y' }]);
    const [c] = findConflicts([a, b]);
    expect(formatConflict(c)).toBe('[*:engaged] keyDown(Enter) — declared by a, b');
  });
});

describe('findConflicts — predicate targets', () => {
  it('does NOT flag two different `kindOf` predicates', () => {
    // The route grammar renders every predicate as one token, so bucketing on
    // the rendered target reported select's resize / rotate / move drags as a
    // three-way conflict. They are three different predicates.
    const a = tool('a', [
      { spec: { kind: 'drag', target: { kindOf: hitPredicate(() => true) } }, actionId: 'x' },
      { spec: { kind: 'drag', target: { kindOf: hitPredicate(() => false) } }, actionId: 'y' },
    ]);
    expect(findConflicts([a])).toEqual([]);
  });

  it('DOES flag the same predicate function bound twice', () => {
    const kindOf = () => true;
    const a = tool('a', [
      { spec: { kind: 'drag', target: { kindOf } }, actionId: 'x' },
    ]);
    const b = tool('b', [
      { spec: { kind: 'drag', target: { kindOf } }, actionId: 'y' },
    ]);
    // Distinct wrappers around one function match the same hits, as a shared wrapper does.
    const shared = { kindOf };
    const c = tool('c', [{ spec: { kind: 'drag', target: shared }, actionId: 'x' }]);
    const d = tool('d', [{ spec: { kind: 'drag', target: shared }, actionId: 'y' }]);
    expect(findConflicts([a, b])).toHaveLength(1);
    expect(findConflicts([c, d])).toHaveLength(1);
  });
});

describe('findScopedConflicts', () => {
  it('does NOT flag two registry tools — they take turns in the active slot', () => {
    // `rect` and `ellipse` both bind a bare drag. Only one can be active.
    const a = tool('rect', [{ spec: { kind: 'drag' }, actionId: 'insert' }]);
    const b = tool('ellipse', [{ spec: { kind: 'drag' }, actionId: 'insert' }]);
    expect(findScopedConflicts({ registry: [a, b] })).toEqual([]);
  });

  it('flags two ambient tools — all of them are live at once', () => {
    const a = tool('a', [clickRect('x')]);
    const b = tool('b', [clickRect('y')]);
    const found = findScopedConflicts({ registry: [], ambient: [a, b] });
    expect(found).toHaveLength(1);
    expect(found[0].ownerIds).toEqual(['a', 'b']);
  });

  it('does NOT flag an ambient tool against a registry tool — scope decides', () => {
    // `matchSorted` walks hotkey > active > ambient and only sorts by
    // specificity within a scope, so active beating ambient is the design.
    const active = tool('select', [clickRect('x')]);
    const amb = tool('hud', [clickRect('y')]);
    expect(findScopedConflicts({ registry: [active], ambient: [amb] })).toEqual([]);
  });

  it('flags a tool that collides with itself, in either scope', () => {
    const selfish = tool('a', [clickRect('x'), clickRect('y')]);
    expect(findScopedConflicts({ registry: [selfish] })).toHaveLength(1);
    expect(findScopedConflicts({ registry: [], ambient: [selfish] })).toHaveLength(1);
  });

  it('flags two hotkey-capable registry tools — the stack holds both', () => {
    const a = { ...tool('a', [clickRect('x')]), def: { hotkey: 'space' } } as never;
    const b = { ...tool('b', [clickRect('y')]), def: { hotkey: 'h' } } as never;
    expect(findScopedConflicts({ registry: [a, b] })).toHaveLength(1);
  });

  it('flags two entries that declare an offhand trigger themselves', () => {
    const a = { ...tool('a', [clickRect('x')]), eligibility: { focus: true, offhand: 'space' } } as never;
    const b = { ...tool('b', [clickRect('y')]), eligibility: { focus: true, offhand: 'h' } } as never;
    expect(findScopedConflicts({ registry: [a, b] })).toHaveLength(1);
  });

  it('accepts the registry as a record, matching useTools', () => {
    const a = tool('a', [clickRect('x'), clickRect('y')]);
    expect(findScopedConflicts({ registry: { a } })).toHaveLength(1);
  });

  it('reports each conflict once even when several scopes surface it', () => {
    const selfish = tool('a', [clickRect('x'), clickRect('y')]);
    const other = tool('b', [{ spec: { kind: 'wheel' }, actionId: 'z' }]);
    const found = findScopedConflicts({ registry: [], ambient: [selfish, other] });
    // Found once as a self-collision and again in the ambient-wide pass.
    expect(found).toHaveLength(1);
  });
});

describe('reportRouteConflicts', () => {
  it('warns once per conflict and returns them', () => {
    const warn = vi.fn();
    const a = tool('a', [clickRect('x')]);
    const b = tool('b', [clickRect('y')]);
    const found = reportRouteConflicts({ registry: [], ambient: [a, b] }, warn);
    expect(found).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('route conflict');
    expect(warn.mock.calls[0][0]).toContain('[*:*] click => empty — declared by a, b');
  });

  it('stays silent on a conflict-free tool set', () => {
    const warn = vi.fn();
    expect(reportRouteConflicts({ registry: [tool('a', [clickRect()])] }, warn)).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('findScopedConflicts — buckets nothing escapes', () => {
  // An action with two identical default bindings is ambiguous in whatever
  // slot it occupies. The self-check iterated the raw ambient tools only, and
  // both group passes are guarded on having more than one member, so a lone
  // action was checked by nothing at all.
  it('checks a lone action against itself', () => {
    const doubled = {
      id: 'zoomStep', label: 'zoomStep', scope: 'hotkey',
      defaultBinding: [
        { kind: 'key', key: '=' },
        { kind: 'key', key: '=', mods: {} },
      ],
      invoker: { timing: 'immediate', run: () => {} },
    } as never;
    const c = findScopedConflicts({ registry: [], ambient: [], actions: [doubled] });
    expect(c.map((x) => x.ownerIds.join(','))).toContain('zoomStep,zoomStep');
  });

  // `Conflict.target` renders every predicate as the flat token `'predicate'`,
  // but the buckets key on the predicate's identity. Deduping the reported
  // conflicts on the rendered token collapsed two genuinely distinct predicate
  // collisions into one, and the second stayed silent after the first was fixed.
  it('keeps two collisions on different predicates apart', () => {
    // Shared target objects: predicate entries bucket by the target's own
    // identity, so two separately-written literals are deliberately two
    // different targets and would not collide at all.
    const rectTarget = { kindOf: hitPredicate(() => true) };
    const ellipseTarget = { kindOf: hitPredicate(() => true) };
    const two = (id: string) => ({
      id, eligibility: { always: true },
      bindings: [
        { spec: { kind: 'drag', target: rectTarget }, actionId: `${id}.r` },
        { spec: { kind: 'drag', target: ellipseTarget }, actionId: `${id}.e` },
      ],
    } as unknown as Tool);
    const c = findScopedConflicts({ registry: [], ambient: [two('a'), two('b')] });
    expect(c.filter((x) => x.target === 'predicate')).toHaveLength(2);
  });
});

// `matchKey` matches any member of a key list, case-insensitively, so two specs
// whose key sets overlap really do collide. The conflict row collapsed the
// alternatives into one token (`'h|H'`), which bucketed them apart from a spec
// naming a single member — `routesForSpec` in the same file already emits one
// route per alternative "because each is separately conflictable".
it('finds a numpad navigation tie only when a binding can take the physical numpad key', () => {
  const numbered = (code?: string) => tool('number', [{
    spec: { kind: 'key', key: '1', ...(code ? { code } : {}) }, actionId: 'number',
  }]);
  const end = tool('end', [{ spec: { kind: 'key', key: 'End' }, actionId: 'end' }]);
  expect(findConflicts([numbered('Numpad1'), end])).toHaveLength(1);
  expect(findConflicts([numbered(), end])).toEqual([]);
});

describe('findConflicts — key alternatives', () => {
  const keyTool = (id: string, key: string | string[]) => ({
    id, eligibility: { always: true },
    bindings: [{ spec: { kind: 'key', key, mods: { shift: true } }, actionId: `${id}.go` }],
  } as unknown as Tool);

  it('flags an alternative list against a single key it contains', () => {
    const c = findConflicts([keyTool('flip', ['h', 'H']), keyTool('mine', 'H')]);
    expect(c.map((x) => x.ownerIds.sort().join(','))).toContain('flip,mine');
  });

  it('flags two lists that overlap without being equal', () => {
    const c = findConflicts([
      keyTool('a', ['Delete', 'Backspace']),
      keyTool('b', ['Backspace', 'Escape']),
    ]);
    expect(c.map((x) => x.ownerIds.sort().join(','))).toContain('a,b');
  });

  it('still says nothing for lists that do not overlap', () => {
    expect(findConflicts([keyTool('a', ['q']), keyTool('b', ['w', 'e'])])).toEqual([]);
  });
});

// Two bindings on one tuple collide only if both can be eligible at once. A
// mode's Escape exit is eligible only in that mode, so two modes' exits share
// `keyDown(Escape)` and can never both fire.
describe('findScopedConflicts — mutually exclusive eligibility', () => {
  const exitable = (id: string): ModeDefinition => ({
    id, kind: 'soft', allows: [], scoping: false, exit: { shortcut: 'Escape' },
  });

  it('does not flag two modes that each exit on Escape', () => {
    const registry = createModeRegistry({
      modes: [{ id: 'draw', kind: 'soft', allows: [], scoping: false }, exitable('focus'), exitable('review')],
      initial: 'draw',
    });
    const { actions } = createModeShortcutsContribution(registry, { exit: () => {} });
    expect(findScopedConflicts({ registry: [], actions })).toEqual([]);
  });

  const esc = (id: string, eligible?: unknown) => ({
    id, label: id, scope: 'hotkey',
    defaultBinding: { kind: 'key', key: 'Escape', phase: [{ channel: '*', phase: 'initial' }] },
    eligible,
    invoker: { timing: 'immediate', run: () => {} },
  } as never);

  const focusAndReview = [activeModeOf(exitable('focus')), activeModeOf(exitable('review'))];

  it('still flags two actions whose rules can hold together', () => {
    const c = findScopedConflicts({
      registry: [],
      actions: [esc('a', { mode: 'focus' }), esc('b', { selection: { empty: false } })],
      modes: focusAndReview,
    });
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['a,b']);
  });

  // A gated action whose rule holds outranks an ungated tie at the hotkey tier as at the ambient one (`preferContextual`).
  it('does not flag an ungated hotkey action against gated ones', () => {
    const c = findScopedConflicts({
      registry: [],
      actions: [esc('a', { mode: 'focus' }), esc('b', { mode: 'review' }), esc('c')],
      modes: focusAndReview,
    });
    expect(c).toEqual([]);
  });

  it('does not flag a held tool against a gated hotkey action, and still flags it against an ungated one', () => {
    const held = { id: 'hand', eligibility: { focus: true, offhand: 'space' }, bindings: [{ spec: { kind: 'key', key: 'Escape', phase: [{ channel: '*', phase: 'initial' }] }, actionId: 'hand.esc' }] } as unknown as Tool;
    const gated = findScopedConflicts({ registry: [held], actions: [esc('a', { mode: 'focus' })], modes: focusAndReview });
    // Held, it is no tie; active, the hotkey action outranks it.
    expect(gated.map((x) => x.shadows)).toEqual([true]);
    const ungated = findScopedConflicts({ registry: [held], actions: [esc('c')], modes: focusAndReview });
    expect(ungated.map((x) => x.ownerIds.join(','))).toEqual(['hand,c']);
  });
});

describe('findScopedConflicts — actions gated by different rules', () => {
  const dragAction = (id: string, eligible: unknown) => ({
    id, label: id,
    defaultBinding: { kind: 'drag' },
    eligible,
    invoker: { timing: 'immediate', run: () => {} },
  } as never);
  const shapes = dragAction('insert', { capability: 'shape.create' });
  const marquee = dragAction('areaSelect', { capability: 'node.select' });

  const exitableMode = (id: string): ModeDefinition => ({ id, kind: 'soft', allows: [], scoping: false });

  it('flags two whose rules the kit\'s normal mode lets hold together', () => {
    const c = findScopedConflicts({ registry: [], actions: [shapes, marquee] });
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['insert,areaSelect']);
  });

  it('does not flag them when no mode allows both', () => {
    const modes = [
      { id: 'draw', allowedCapabilities: new Set(['shape.create']) },
      { id: 'pick', allowedCapabilities: new Set(['node.select']) },
    ];
    expect(findScopedConflicts({ registry: [], actions: [shapes, marquee], modes })).toEqual([]);
  });

  it('flags them when one of the modes allows both', () => {
    const modes = [
      { id: 'draw', allowedCapabilities: new Set(['shape.create']) },
      { id: 'both', allowedCapabilities: new Set(['shape.create', 'node.select']) },
    ];
    expect(findScopedConflicts({ registry: [], actions: [shapes, marquee], modes })).toHaveLength(1);
  });

  it('reads a mode rule against each mode id', () => {
    const inFocus = dragAction('a', { mode: 'focus' });
    const inReview = dragAction('b', { mode: { in: ['review', 'focus'] } });
    const modes = [activeModeOf(exitableMode('focus')), activeModeOf(exitableMode('review'))];
    expect(findScopedConflicts({ registry: [], actions: [inFocus, inReview], modes })).toHaveLength(1);
    const onlyReview = dragAction('b', { mode: 'review' });
    expect(findScopedConflicts({ registry: [], actions: [inFocus, onlyReview], modes })).toEqual([]);
  });

  it('does not flag a gated action against an ungated one', () => {
    const pan = dragAction('viewport.dragPan', undefined);
    expect(findScopedConflicts({ registry: [], actions: [shapes, pan] })).toEqual([]);
  });
});

describe('rulesExclusive', () => {
  it.each([
    [{ mode: 'a' }, { mode: 'b' }, true],
    [{ mode: 'a' }, { mode: 'a' }, false],
    [{ mode: 'a' }, { mode: { not: 'a' } }, true],
    [{ mode: { in: ['a', 'b'] } }, { mode: { in: ['c'] } }, true],
    [{ mode: { in: ['a', 'b'] } }, { mode: { not: 'a' } }, false],
    [{ mode: { not: 'a' } }, { mode: { not: 'b' } }, false],
    [{ selection: { empty: true } }, { selection: { empty: false } }, true],
    [{ selection: { empty: true } }, { selection: { atLeast: 1 } }, true],
    [{ selection: { is: 2 } }, { selection: { is: 3 } }, true],
    [{ selection: { atLeast: 2 } }, { selection: { is: 3 } }, false],
    [{ focused: true }, { focused: false }, true],
    [{ actionIs: 'move' }, { actionIs: 'resize' }, true],
    [{ actionIs: 'move' }, { gesturing: false }, true],
    [{ all: [{ focused: true }, { mode: 'a' }] }, { mode: 'b' }, true],
    [{ any: [{ mode: 'a' }, { mode: 'b' }] }, { mode: 'c' }, true],
    [{ any: [{ mode: 'a' }, { mode: 'b' }] }, { mode: 'b' }, false],
    [{ not: { mode: 'a' } }, { mode: 'a' }, true],
    [{ any: [] }, { mode: 'a' }, true],
    [{ when: () => false }, { mode: 'a' }, false],
    [{ capability: 'x' }, { capability: { not: 'x' } }, true],
  ] as const)('%j vs %j → %s', (a, b, expected) => {
    expect(rulesExclusive(a as never, b as never)).toBe(expected);
    expect(rulesExclusive(b as never, a as never)).toBe(expected);
  });
});

describe('findConflicts — `mod` against the key it resolves to', () => {
  const wheel = (mods: object, actionId: string, params?: unknown) =>
    ({ spec: { kind: 'wheel', mods }, actionId, ...(params === undefined ? {} : { opts: { params } }) });

  it('flags `mod` against `ctrl`, which are one key off a Mac', () => {
    const c = findConflicts([tool('a', [wheel({ mod: true }, 'x')]), tool('b', [wheel({ ctrl: true }, 'y')])]);
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['a,b']);
  });

  it('flags `mod` against `meta`, which are one key on a Mac', () => {
    const c = findConflicts([tool('a', [wheel({ mod: true }, 'x')]), tool('b', [wheel({ meta: true }, 'y')])]);
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['a,b']);
  });

  it('reads a `ctrl` or `meta` spelled out beside `mod`, as the matcher does', () => {
    // Both are Cmd+Ctrl on a Mac; off one, Ctrl against Ctrl+Win.
    const c = findConflicts([
      tool('a', [wheel({ mod: true, ctrl: true }, 'x')]), tool('b', [wheel({ meta: true, ctrl: true }, 'y')]),
    ]);
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['a,b']);
  });

  it('reports a pair that ties on both platforms once', () => {
    const c = findConflicts([tool('a', [wheel({ shift: true }, 'x')]), tool('b', [wheel({ shift: true }, 'y')])]);
    expect(c).toHaveLength(1);
  });

  it('lets one action bind `mod` and `ctrl` to the same thing: the same on one platform, different on the other', () => {
    const zoom = tool('zoom', [wheel({ mod: true }, 'zoom', { kind: 'wheel' }), wheel({ ctrl: true }, 'zoom', { kind: 'wheel' })]);
    expect(findConflicts([zoom])).toEqual([]);
  });

  it('flags the same pair when their params differ, since which one fires then matters', () => {
    const zoom = tool('zoom', [wheel({ mod: true }, 'zoom', { kind: 'wheel' }), wheel({ ctrl: true }, 'zoom', { kind: 'pinch' })]);
    expect(findConflicts([zoom])).toHaveLength(1);
  });

  it.each([{ behaviors: ['snap'] }, { dragThresholdPx: 12 }, { roles: { snap: 'Shift' } }])(
    'flags bindings of the same drag with different invocation options %j', (options) => {
      const drag = (mods: object, opts: object) => ({ spec: { kind: 'drag', mods }, actionId: 'move', opts });
      const move = (other: object) => tool('move', [drag({ mod: true }, options), drag({ ctrl: true }, other)]);
      expect(findConflicts([move({})])).toHaveLength(1);
      expect(findConflicts([move(options)])).toEqual([]);
    },
  );

  it('names such an action once beside a binding both its copies meet, in one conflict', () => {
    const zoom = tool('zoom', [wheel({ mod: true }, 'zoom', { kind: 'wheel' }), wheel({ ctrl: true }, 'zoom', { kind: 'wheel' })]);
    const dolly = tool('dolly', [wheel({ ctrl: true }, 'dolly')]);
    expect(findConflicts([zoom, dolly]).map((x) => x.ownerIds.join(','))).toEqual(['zoom,dolly']);
  });

  it('flags the same pair on two actions of one owner', () => {
    const t = tool('t', [wheel({ mod: true }, 'zoom'), wheel({ ctrl: true }, 'pan')]);
    expect(findConflicts([t])).toHaveLength(1);
  });
});

// A binding that says it yields steps aside when its action declines, so the
// pair it leads is ordered on purpose and not by accident.
describe('findConflicts — a binding that yields', () => {
  const drag = (actionId: string, yields?: boolean) => ({
    spec: { kind: 'drag' }, actionId, ...(yields ? { opts: { yields: true } } : {}),
  });

  it('does not flag a yielding binding declared ahead of the one it falls to', () => {
    expect(findConflicts([tool('a', [drag('first', true), drag('second')])])).toEqual([]);
  });

  it('still flags a yielding binding declared behind one that does not yield', () => {
    expect(findConflicts([tool('a', [drag('first'), drag('second', true)])])).toHaveLength(1);
  });

  it('still flags the two behind a yielding binding', () => {
    const c = findConflicts([tool('a', [drag('first', true), drag('second'), drag('third')])]);
    expect(c).toHaveLength(1);
    expect(c[0].ownerIds).toEqual(['a', 'a']);
  });
});

describe('findScopedConflicts — a mode entry key another mode leaves on', () => {
  const modes: ModeDefinition[] = [
    { id: 'draw', kind: 'soft', allows: [], scoping: false },
    { id: 'edit', kind: 'soft', allows: [], scoping: false, entry: { shortcut: 'Enter' } },
    { id: 'notes', kind: 'soft', allows: [], scoping: false, exit: { shortcut: 'Enter' } },
    { id: 'crop', kind: 'strict', allows: [], scoping: false, commit: { shortcut: 'Enter' } },
  ];
  const registry = () => createModeRegistry({ modes, initial: 'draw' });
  const active = modes.map(activeModeOf);

  it.each([false, true])('reports only unconditional entry conflicts in either mode order (reverse %s)', (reverse) => {
    const registry = createModeRegistry({ modes: reverse ? [...modes].reverse() : modes, initial: 'draw' });
    const handlers = { enter: () => {}, exit: () => {} };
    const { actions } = createModeShortcutsContribution(registry, handlers);
    expect(findScopedConflicts({ registry: [], actions, modes: active })).toHaveLength(1);
    const conditional = createModeShortcutsContribution(registry, { ...handlers, canEnter: () => false });
    expect(findScopedConflicts({ registry: [], actions: conditional.actions, modes: active })).toEqual([]);
  });

  it('reports tied commit/cancel and exit/discard shortcuts', () => {
    const crop: ModeDefinition = { id: 'crop', kind: 'strict', allows: [], scoping: false, commit: { shortcut: 'Enter' }, cancel: { shortcut: 'Enter' } };
    const notes: ModeDefinition = { id: 'notes', kind: 'soft', allows: [], scoping: false, exit: { shortcut: 'Escape' }, discard: { shortcut: 'Escape' } };
    const modes = [crop, notes];
    const registry = createModeRegistry({ modes, initial: 'notes' });
    const noop = () => {};
    const { actions } = createModeShortcutsContribution(registry, { commit: noop, cancel: noop, exit: noop, discard: noop });
    expect(findScopedConflicts({ registry: [], actions, modes: modes.map(activeModeOf) })).toHaveLength(2);
  });

  it('is not flagged when the host says when a mode can be entered', () => {
    const { actions } = createModeShortcutsContribution(registry(), { enter: () => {}, commit: () => {}, canEnter: () => true });
    expect(findScopedConflicts({ registry: [], actions, modes: active })).toEqual([]);
  });

  it('is not flagged against a strict mode, which no entry key is live in', () => {
    const { actions } = createModeShortcutsContribution(registry(), { enter: () => {}, commit: () => {} });
    expect(findScopedConflicts({ registry: [], actions, modes: active })).toEqual([]);
  });

  it('is flagged when nothing keeps the entry key out of the other soft mode', () => {
    const { actions } = createModeShortcutsContribution(registry(), { enter: () => {}, exit: () => {}, commit: () => {} });
    expect(findScopedConflicts({ registry: [], actions, modes: active })).toHaveLength(1);
  });
});

// A hotkey-tier action outranks the active tool, so a tool binding the same tuple never fires while the action is enabled.
describe('findScopedConflicts — a hotkey action over a tool', () => {
  const keyAction = (id: string, key: string, eligible?: unknown) => ({
    id, label: id, scope: 'hotkey', defaultBinding: { kind: 'key', key }, ...(eligible ? { eligible } : {}),
    invoker: { timing: 'immediate', run: () => {} },
  } as never);
  const finisher = { id: 'slice', eligibility: { focus: true }, bindings: [{ spec: { kind: 'key', key: 'Enter' }, actionId: 'slice.finish' }] } as unknown as Tool;

  it('reports a hotkey action shadowing a tool\'s key', () => {
    const c = findScopedConflicts({ registry: [finisher], actions: [keyAction('open', 'Enter')] });
    expect(c.map((x) => [x.ownerIds.join(','), x.shadows])).toEqual([['open,slice', true]]);
    expect(formatConflict(c[0]!)).toContain('open, slice');
  });

  it('reports a gated one too, since its rule holding is when it shadows', () => {
    expect(findScopedConflicts({ registry: [finisher], actions: [keyAction('open', 'Enter', { selection: { empty: false } })] })).toHaveLength(1);
  });

  it('says nothing for a key the tool does not bind', () => {
    expect(findScopedConflicts({ registry: [finisher], actions: [keyAction('open', 'L')] })).toEqual([]);
  });

  it('says a shadow outranks rather than ties', () => {
    const warn = vi.fn();
    reportRouteConflicts({ registry: [finisher], actions: [keyAction('open', 'Enter')] }, warn);
    expect(String(warn.mock.calls[0]![0])).toContain('outranks');
  });
});
