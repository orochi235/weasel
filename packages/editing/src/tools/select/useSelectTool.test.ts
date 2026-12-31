import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { useSelectTool } from './useSelectTool';
import { ActionDisabledReason, matchSorted, type ScopedBinding } from '@weasel-js/routing';
import type { Action, ActionDeps } from '@weasel-js/routing';
import { intentOf, type SelectPolicy } from '@weasel-js/select';

type Mods = { alt: boolean; ctrl: boolean; meta: boolean; shift: boolean };
const NO_MODS: Mods = { alt: false, ctrl: false, meta: false, shift: false };

/** A `SelectionApi` stub exposing only what the two select actions touch. */
function selectionStub(current: string[], policy: SelectPolicy = { mode: 'multiple', toggle: 'shift' }) {
  const applyClick = vi.fn();
  const set = vi.fn();
  const clear = vi.fn();
  const intent = (mods: Mods) => intentOf(mods, policy);
  return {
    api: { get: () => current, current, applyClick, set, clear, intentOf: intent } as never,
    applyClick,
    set,
    clear,
  };
}

function actionOf(tool: { actions?: readonly Action[] }, id: string): Action {
  const action = tool.actions?.find((a) => a.id === id);
  if (!action) throw new Error(`${id} not declared on the tool`);
  return action;
}

/** Fire `select.pick` the way a press dispatch would. */
function press(
  tool: { actions?: readonly Action[] },
  selection: unknown,
  over: { world?: { x: number; y: number }; mods?: Partial<Mods> } = {},
) {
  const action = actionOf(tool, 'select.pick');
  if (action.invoker?.timing !== 'immediate') throw new Error('expected immediate');
  action.invoker.run({ selection } as unknown as ActionDeps, {
    world: over.world ?? { x: 50, y: 50 },
    mods: { ...NO_MODS, ...over.mods },
  });
}

/** Fire `select.collapseDeferred` the way a click dispatch would, honoring the
 *  `enabled` gate the dispatcher consults first. */
function release(
  tool: { actions?: readonly Action[] },
  selection: unknown,
  mods: Partial<Mods> = {},
): 'ran' | 'declined' {
  const action = actionOf(tool, 'select.collapseDeferred');
  if (action.enabled?.({ selection } as unknown as ActionDeps) !== true) return 'declined';
  if (action.invoker?.timing !== 'immediate') throw new Error('expected immediate');
  action.invoker.run({ selection } as unknown as ActionDeps, { mods: { ...NO_MODS, ...mods } });
  return 'ran';
}

const minimalAdapter = {
  // MoveAdapter
  getNode: (id: string) => ({ id }),
  getNodes: () => [],
  getPose: (_id: string) => ({ x: 0, y: 0, width: 10, height: 10 }),
  getParent: (_id: string) => null,
  getChildren: (_parentId: string | null) => [],
  setPose: vi.fn(),
  setParent: vi.fn(),
  // AreaSelectAdapter
  hitTestArea: () => [],
  getSelection: () => [],
  setSelection: vi.fn(),
  applyOps: vi.fn(),
} as any;

function mount(options: Record<string, unknown> = {}) {
  const { result } = renderHook(() =>
    useSelectTool(minimalAdapter, { pickEvery: () => [], ...options } as any),
  );
  return result.current;
}

describe('useSelectTool', () => {
  it('declares id "select" and an idle cursor', () => {
    const tool = mount();
    expect(tool.id).toBe('select');
    const cursor = tool.cursor;
    expect(typeof cursor === 'function' ? cursor() : cursor).toBe('default');
  });

  it('press over a body selects it', () => {
    const tool = mount({ pickEvery: () => ['hit-id'] });
    const sel = selectionStub(['hit-id']);
    press(tool, sel.api);
    expect(sel.applyClick).toHaveBeenCalledWith('hit-id', NO_MODS);
  });

  it('press picks the child over its container when both are in pickEvery', () => {
    // Regression: the container's bounds also cover the child, so a press
    // inside the child returns ['F','f1'] (parent first via demo iteration
    // order). Naively taking ids[0] selects the container; with the
    // parent/child collapse the deepest descendant — f1 — wins.
    const parents: Record<string, string | null> = { F: null, f1: 'F' };
    const adapter = { ...minimalAdapter, getParent: (id: string) => parents[id] ?? null } as any;
    const { result } = renderHook(() =>
      useSelectTool(adapter, { pickEvery: () => ['F', 'f1'] } as any),
    );
    const sel = selectionStub(['f1']);
    press(result.current, sel.api);
    expect(sel.applyClick).toHaveBeenCalledWith('f1', NO_MODS);
  });

  it('press over empty does NOT clear the selection (that is clearSelection, on release)', () => {
    const tool = mount();
    const sel = selectionStub(['a', 'b']);
    press(tool, sel.api);
    expect(sel.clear).not.toHaveBeenCalled();
    expect(sel.set).not.toHaveBeenCalled();
    expect(sel.applyClick).not.toHaveBeenCalled();
  });

  it('pressing a member of a multi-selection defers the collapse, so a drag moves the whole set', () => {
    const tool = mount({ pickEvery: () => ['a'] });
    const sel = selectionStub(['a', 'b', 'c']);
    press(tool, sel.api);
    expect(sel.applyClick).not.toHaveBeenCalled();
  });

  /** An adapter whose `g` is a group (pose derived from its children) and `box` a place (pose of its own). */
  function nestedAdapter(parents: Record<string, string | null>) {
    const envelope = { dependsOn: 'children', derivePose: () => null };
    return {
      ...minimalAdapter,
      getParent: (id: string) => parents[id] ?? null,
      getNode: (id: string) => (id === 'g' ? { id, ...envelope } : { id }),
    } as any;
  }

  it('pressing a member of a selected group defers, so a drag moves the group and a click selects the member', () => {
    const adapter = nestedAdapter({ g: null, inner: 'g', m: 'inner' });
    const { result } = renderHook(() => useSelectTool(adapter, { pickEvery: () => ['m'] } as any));
    const sel = selectionStub(['g']);
    press(result.current, sel.api);
    expect(sel.applyClick).not.toHaveBeenCalled();
    expect(release(result.current, sel.api)).toBe('ran');
    expect(sel.applyClick).toHaveBeenCalledWith('m', NO_MODS);
  });

  it('pressing a member of a selected container with its own pose picks the member on the press', () => {
    const adapter = nestedAdapter({ box: null, m: 'box' });
    const { result } = renderHook(() => useSelectTool(adapter, { pickEvery: () => ['m'] } as any));
    const sel = selectionStub(['box']);
    press(result.current, sel.api);
    expect(sel.applyClick).toHaveBeenCalledWith('m', NO_MODS);
  });

  it('shift-pressing a member of a selected group extends on the press, as any extend does', () => {
    const adapter = nestedAdapter({ g: null, m: 'g' });
    const { result } = renderHook(() => useSelectTool(adapter, { pickEvery: () => ['m'] } as any));
    const sel = selectionStub(['g']);
    press(result.current, sel.api, { mods: { shift: true } });
    expect(sel.applyClick).toHaveBeenCalledWith('m', { ...NO_MODS, shift: true });
  });

  it('a sub-threshold release after a deferred press collapses to the pressed id', () => {
    const tool = mount({ pickEvery: () => ['a'] });
    const sel = selectionStub(['a', 'b', 'c']);
    press(tool, sel.api);
    expect(release(tool, sel.api)).toBe('ran');
    expect(sel.applyClick).toHaveBeenCalledWith('a', NO_MODS);
  });

  it('collapseDeferred declines when nothing was deferred, so ambient click bindings still win', () => {
    // It is bound with no target at ACTIVE scope, so without this gate it
    // would outrank ambient click bindings (selectAnchor) on every click.
    const tool = mount({ pickEvery: () => ['solo'] });
    const sel = selectionStub(['solo']);
    press(tool, sel.api);            // single selection → nothing deferred
    expect(release(tool, sel.api)).toBe('declined');
    expect(actionOf(tool, 'select.collapseDeferred').enabled?.({ selection: sel.api } as unknown as ActionDeps))
      .toBe(ActionDisabledReason.NotApplicable);
  });

  it('a deferred collapse applies the modifiers the press was classified with, not the release\'s', () => {
    // Shift pressed only after the button went down must not turn the
    // collapse into a toggle that drops the pressed node.
    const tool = mount({ pickEvery: () => ['a'] });
    const sel = selectionStub(['a', 'b', 'c']);
    press(tool, sel.api);
    expect(release(tool, sel.api, { shift: true })).toBe('ran');
    expect(sel.applyClick).toHaveBeenCalledWith('a', NO_MODS);
  });

  it('a locked Shift-press defers nothing, so its release leaves the selection alone', () => {
    // Shift reads as a replace here, but the anchor edit owns Shift-click.
    const tool = mount({ pickEvery: () => ['a'], extendClickLocked: () => true });
    const sel = selectionStub(['a', 'b'], { mode: 'multiple', toggle: 'meta' });
    press(tool, sel.api, { mods: { shift: true } });
    expect(release(tool, sel.api, { shift: true })).toBe('declined');
    expect(sel.applyClick).not.toHaveBeenCalled();
  });

  it('a deferred collapse fires once and then disarms', () => {
    const tool = mount({ pickEvery: () => ['a'] });
    const sel = selectionStub(['a', 'b', 'c']);
    press(tool, sel.api);
    expect(release(tool, sel.api)).toBe('ran');
    expect(release(tool, sel.api)).toBe('declined');
    expect(sel.applyClick).toHaveBeenCalledTimes(1);
  });

  it('pickBest (when supplied) replaces pickEvery + topmostOf', () => {
    const pickBest = vi.fn(() => 'group-1');
    const tool = mount({ pickEvery: () => ['leaf', 'group-1'], pickBest });
    const sel = selectionStub([]);
    press(tool, sel.api);
    expect(pickBest).toHaveBeenCalledWith({ x: 50, y: 50 }, false, []);
    expect(sel.applyClick).toHaveBeenCalledWith('group-1', NO_MODS);
  });

  it('uses the default hit when a custom pick returns an unrelated node', () => {
    const tool = mount({ pickEvery: () => ['leaf'], pickBest: () => 'stale' });
    const sel = selectionStub([]);
    press(tool, sel.api);
    expect(sel.applyClick).toHaveBeenCalledWith('leaf', NO_MODS);
  });

  it('pickBest returning null means "no body hit" — nothing is selected', () => {
    const tool = mount({ pickEvery: () => ['anything'], pickBest: () => null });
    const sel = selectionStub([]);
    press(tool, sel.api);
    expect(sel.applyClick).not.toHaveBeenCalled();
  });

  it('pickBest receives the alt modifier and the current selection', () => {
    const pickBest = vi.fn(() => 'sub');
    const tool = mount({ pickEvery: () => ['outer', 'sub'], pickBest });
    press(tool, selectionStub(['outer']).api, { mods: { alt: true } });
    expect(pickBest).toHaveBeenCalledWith({ x: 50, y: 50 }, true, ['outer']);
  });

  it('shift-press on an unselected node forwards the modifier to applyClick on the press', () => {
    // applyClick is the single source of selection mutation: the action hands
    // the modifiers through and applyClick decides add / remove / replace
    // against the host's configured extend key.
    const tool = mount({ pickEvery: () => ['d'] });
    const sel = selectionStub(['a', 'b', 'c']);
    press(tool, sel.api, { mods: { shift: true } });
    expect(sel.applyClick).toHaveBeenCalledWith('d', { ...NO_MODS, shift: true });
  });

  it('shift-press on a selected node holds its toggle back to the release, so a drag moves what it pressed', () => {
    const tool = mount({ pickEvery: () => ['a'] });
    const sel = selectionStub(['a', 'b']);
    press(tool, sel.api, { mods: { shift: true } });
    expect(sel.applyClick).not.toHaveBeenCalled();
    expect(release(tool, sel.api)).toBe('ran');
    expect(sel.applyClick).toHaveBeenCalledExactlyOnceWith('a', { ...NO_MODS, shift: true });
  });

  it('alt-press falls through to plain selection (clone is alt-DRAG, not alt-click)', () => {
    // Pins the absence of a clone-on-alt-click route, so an accidental future
    // addition gets flagged.
    const tool = mount({ pickEvery: () => ['hit-id'] });
    const sel = selectionStub([]);
    press(tool, sel.api, { mods: { alt: true } });
    expect(sel.applyClick).toHaveBeenCalledWith('hit-id', { ...NO_MODS, alt: true });
  });

  it('extendClickLocked suppresses the selection change on an extend press only', () => {
    // While a path is anchor-edited, a shift-press belongs to the anchor
    // selection. Letting it through would toggle the edited node out of the
    // node selection, which `editAnchors` reads as "the target is gone".
    const tool = mount({ pickEvery: () => ['a'], extendClickLocked: () => true });
    const locked = selectionStub(['a']);
    press(tool, locked.api, { mods: { shift: true } });
    expect(locked.applyClick).not.toHaveBeenCalled();

    // A plain press still re-selects — clicking a different node exits edit
    // mode, which is what you'd expect.
    const plain = selectionStub(['a']);
    press(tool, plain.api);
    expect(plain.applyClick).toHaveBeenCalledWith('a', NO_MODS);
  });

  describe("under the selection's own keys: Cmd toggles, Shift ranges", () => {
    const keys: SelectPolicy = { mode: 'multiple', toggle: 'meta', range: 'shift' };
    const run = (tool: { actions?: readonly Action[] }, id: string, selection: unknown, mods: Partial<Mods>) => {
      const action = actionOf(tool, id);
      if (action.invoker?.timing !== 'immediate') throw new Error('expected immediate');
      action.invoker.run({ selection } as unknown as ActionDeps, { world: { x: 50, y: 50 }, mods: { ...NO_MODS, ...mods } });
    };

    it('a Cmd-press on a member of a multi-selection toggles it on the release', () => {
      const tool = mount({ pickEvery: () => ['a'] });
      const sel = selectionStub(['a', 'b'], keys);
      press(tool, sel.api, { mods: { meta: true } });
      expect(sel.applyClick).not.toHaveBeenCalled();
      release(tool, sel.api);
      expect(sel.applyClick).toHaveBeenCalledWith('a', { ...NO_MODS, meta: true });
    });

    it('extendClickLocked holds back a Cmd-press, and the range key, but not a plain press', () => {
      const tool = mount({ pickEvery: () => ['a'], extendClickLocked: () => true });
      const sel = selectionStub(['a'], keys);
      press(tool, sel.api, { mods: { meta: true } });
      press(tool, sel.api, { mods: { shift: true } });
      expect(sel.applyClick).not.toHaveBeenCalled();
      press(tool, sel.api);
      expect(sel.applyClick).toHaveBeenCalledWith('a', NO_MODS);
    });

    it('a Shift-press that only replaces defers on a member of a multi-selection, as a plain press does', () => {
      const tool = mount({ pickEvery: () => ['a'] });
      const sel = selectionStub(['a', 'b'], { mode: 'multiple', toggle: 'meta' });
      press(tool, sel.api, { mods: { shift: true } });
      expect(sel.applyClick).not.toHaveBeenCalled();
    });

    it('select.deep holds back an extending press while extendClickLocked, by the same keys', () => {
      const tool = mount({ pickEvery: () => ['a'], extendClickLocked: () => true });
      const ranging = selectionStub(['a'], keys);
      run(tool, 'select.deep', ranging.api, { meta: true, alt: true, shift: true });
      expect(ranging.applyClick).not.toHaveBeenCalled();
      // Shift is the anchor edit's own key, so the lock holds it even where the selection reads it as a replace.
      const replacing = selectionStub(['a'], { mode: 'multiple', toggle: 'meta' });
      run(tool, 'select.deep', replacing.api, { meta: true, alt: true, shift: true });
      expect(replacing.applyClick).not.toHaveBeenCalled();
      const plain = selectionStub(['a'], { mode: 'multiple', toggle: 'meta' });
      run(tool, 'select.deep', plain.api, { meta: true, alt: true });
      expect(plain.applyClick).toHaveBeenCalledWith('a', { ctrl: false, meta: false, shift: false });
    });
  });

  it('both selection actions carry the node.select capability rule', () => {
    // This replaces the `selectionAllowed` option the audit added as an
    // interim patch: eligibility is now the single gate, evaluated the same
    // way for the classifier as for `clearSelection`.
    const tool = mount();
    expect(actionOf(tool, 'select.pick').eligible)
      .toEqual({ capability: 'node.select' });
    expect(actionOf(tool, 'select.collapseDeferred').eligible)
      .toEqual({ capability: 'node.select' });
  });

  it('does nothing when no selection dep is registered', () => {
    const tool = mount({ pickEvery: () => ['a'] });
    const invoker = actionOf(tool, 'select.pick').invoker;
    if (invoker?.timing !== 'immediate') throw new Error('expected immediate');
    expect(() =>
      invoker.run({} as ActionDeps, { world: { x: 0, y: 0 }, mods: NO_MODS }),
    ).not.toThrow();
  });
});


describe('useSelectTool — press and drag bindings do not collide', () => {
  function pressEvent(bodyTarget: 'selected-body' | 'unselected-body' | 'empty') {
    return {
      kind: 'pointerdown' as const,
      stage: 'press' as const,
      x: 0, y: 0, clientX: 0, clientY: 0,
      altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
      bodyTarget,
    };
  }

  function selectBindings(): ScopedBinding[] {
    const tool = mount({ pickEvery: () => ['hit-id'] });
    return (tool.bindings ?? []).map((binding) => ({
      binding,
      scope: 'active' as const,
      ownerId: 'select',
    }));
  }

  it.each(['selected-body', 'unselected-body'] as const)(
    'the eager press on %s matches select.pick and no drag binding',
    (body) => {
      const matches = matchSorted(pressEvent(body), selectBindings(), false);
      expect(matches.map((m) => m.binding.actionId)).toEqual(['select.pick']);
    },
  );

  // Nothing to pick there, so the press is left to a binding a tier below. The one binding it
  // matches, `group.leave`, declines unless a group is entered and the press is outside it.
  it('the eager press on empty matches only group.leave', () => {
    const matches = matchSorted(pressEvent('empty'), selectBindings(), false);
    expect(matches.map((m) => m.binding.actionId)).toEqual(['group.leave']);
  });

  it('with no body class at all, the press still reaches select.pick', () => {
    const { bodyTarget: _unwired, ...ev } = pressEvent('empty');
    const matches = matchSorted(ev, selectBindings(), false);
    expect(matches.map((m) => m.binding.actionId)).toEqual(['select.pick']);
  });

  it('a modified press still reaches select.pick', () => {
    for (const mod of ['shiftKey', 'metaKey', 'altKey'] as const) {
      const ev = { ...pressEvent('unselected-body'), [mod]: true };
      const matches = matchSorted(ev, selectBindings(), false);
      expect(matches.map((m) => m.binding.actionId)).toEqual(['select.pick']);
    }
  });

  it('the platform mod key alone reaches select.pick, where it toggles', () => {
    const ev = { ...pressEvent('unselected-body'), ctrlKey: true };
    const matches = matchSorted(ev, selectBindings(), false);
    expect(matches.map((m) => m.binding.actionId)).toEqual(['select.pick']);
  });

  it('the platform mod key with Alt routes to select.deep, ahead of select.pick', () => {
    const ev = { ...pressEvent('unselected-body'), ctrlKey: true, altKey: true };
    const matches = matchSorted(ev, selectBindings(), false);
    expect(matches.map((m) => m.binding.actionId)).toEqual(['select.deep', 'select.pick']);
  });

  it('a Shift-press routed as a range hands applyClick what the tool counts as one', () => {
    const tool = mount({ pickEvery: () => ['a'], between: () => ['x', 'a'] });
    const sel = selectionStub(['x'], { mode: 'multiple', toggle: 'meta', range: 'shift' });
    press(tool, sel.api, { mods: { shift: true } });
    const between = sel.applyClick.mock.calls[0]?.[2] as (from: string, to: string) => readonly string[];
    expect(between('x', 'a')).toEqual(['x', 'a']);
  });
});

// Moving and transforming the selection are ambient bindings now, not the
// select tool's — `selectionContributions.test.ts` pins their routing.
it('binds nothing that moves or transforms the selection', () => {
  const tool = mount({ pickEvery: () => ['hit-id'] });
  const ids = (tool.bindings ?? []).map((b) => b.actionId);
  expect(ids).not.toContain('move');
  expect(ids).not.toContain('clone');
  expect(ids).not.toContain('resize');
  expect(ids).not.toContain('rotate');
});

// useSelectTool no longer publishes its own overlay layer. Marquee paint moved
// to the dispatcher overlay layer (`useDispatcherOverlayLayer`); move ghosts
// moved to the preview-ghost layer (`usePreviewGhostLayer`).

describe('useSelectTool — abandoned renders', () => {
  it('picks through the committed pickEvery, not an abandoned render\'s', () => {
    let tool = null as { actions?: readonly Action[] } | null;
    function Probe({ hit }: { hit: string }) {
      tool = useSelectTool(minimalAdapter, { pickEvery: () => [hit] } as any);
      return null;
    }
    renderThenAbandon('a', 'b', (hit) => createElement(Probe, { hit }));
    const sel = selectionStub([]);
    press(tool!, sel.api);
    expect(sel.applyClick).toHaveBeenCalledExactlyOnceWith('a', NO_MODS);
  });
});
