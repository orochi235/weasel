import { describe, expect, it, vi } from 'vitest';
import { PathBuilder, type PolygonPath, pathToAnchors } from '@weasel-js/geom';
import { ActionDisabledReason, type InvocationCtx, type OngoingInvoker, type ImmediateInvoker } from '@weasel-js/routing';
import { createEditAnchorsDepForTests as makeEditAnchorsDep } from '@weasel-js/core/test-seams';
import { icons } from '@weasel-js/core/icons';
import type { IconSpec } from '@weasel-js/icons';
import {
  cutPathAtAnchorAction,
  deleteAnchorsAction,
  areaSelectAnchorsAction,
  selectAnchorAction,
} from './anchorEditing';
import { nudgeAnchorsUpAction, nudgeAnchorsRightAction } from './anchorNudge';
import { areaSelectAction } from '@weasel-js/editing';

/** Closed triangle at (0,0)-(10,0)-(10,10). Three anchors, flat 0..2. */
function triangle(): PolygonPath {
  const b = new PathBuilder();
  b.moveTo(0, 0);
  b.lineTo(10, 0);
  b.lineTo(10, 10);
  b.close();
  return b.build();
}

/** Dep over a live path, recording every applyEdit. */
function depOverPath(path: PolygonPath, selected: number[] = []) {
  const commits: Array<{ path: PolygonPath; label: string }> = [];
  let current = path;
  const dep = makeEditAnchorsDep({
    editingId: 'p1',
    getEditablePath: () => current,
    applyEdit: (_id, worldPath, label) => {
      current = worldPath as PolygonPath;
      commits.push({ path: current, label });
    },
  });
  dep.setSelectedAnchors(selected);
  return { dep, commits, currentPath: () => current };
}

const ctxWith = (deps: Record<string, unknown>, over: Partial<InvocationCtx> = {}): InvocationCtx => ({
  world: { x: 0, y: 0 },
  screen: { x: 0, y: 0 },
  modifiers: { alt: false, ctrl: false, meta: false, shift: false },
  deps: deps as InvocationCtx['deps'],
  ...over,
});

const immediate = (a: { invoker?: unknown }) => a.invoker as ImmediateInvoker;
const ongoing = (a: { invoker?: unknown }) => a.invoker as OngoingInvoker;

describe('nudgeAnchors', () => {
  it('draws the nudge glyph turned the way each action moves', () => {
    const drawn = (spec: IconSpec | string | undefined) => icons.icons[((typeof spec === 'object' ? spec.name : spec) ?? '').replace(/^core:/, '')]?.body;
    expect(drawn(nudgeAnchorsRightAction.icon)).toContain('rotate(0 10 10)');
    expect(drawn(nudgeAnchorsUpAction.icon)).toContain('rotate(-90 10 10)');
    // With no direction, it points right.
    expect(drawn('core:nudgeAnchors')).toContain('rotate(0 10 10)');
  });

  it('moves only the selected anchors', () => {
    const { dep, commits } = depOverPath(triangle(), [1]);
    immediate(nudgeAnchorsUpAction).run(dep2(dep), { magnitude: 'small' });
    expect(commits).toHaveLength(1);
    const anchors = pathToAnchors(commits[0].path).anchors[0];
    expect(anchors[0].y).toBeCloseTo(0);
    expect(anchors[1].y).toBeCloseTo(-1);
    expect(anchors[2].y).toBeCloseTo(10);
  });

  it('uses the big step for the shift binding', () => {
    const { dep, commits } = depOverPath(triangle(), [1]);
    immediate(nudgeAnchorsRightAction).run(dep2(dep), { magnitude: 'big' });
    expect(pathToAnchors(commits[0].path).anchors[0][1].x).toBeCloseTo(20);
  });

  it('does nothing with no anchors selected', () => {
    const { dep, commits } = depOverPath(triangle(), []);
    immediate(nudgeAnchorsUpAction).run(dep2(dep), undefined);
    expect(commits).toHaveLength(0);
  });

  it('declares both a bare and a shift binding per direction', () => {
    const bindings = nudgeAnchorsUpAction.defaultBinding as Array<{ spec: { mods?: object } }>;
    expect(bindings).toHaveLength(2);
    expect(bindings[0].spec.mods).toBeUndefined();
    expect(bindings[1].spec.mods).toEqual({ shift: true });
  });
});

describe('deleteAnchors', () => {
  it('removes the selected anchor and clears the selection', () => {
    const { dep, commits } = depOverPath(triangle(), [1]);
    immediate(deleteAnchorsAction).run(dep2(dep), undefined);
    expect(commits).toHaveLength(1);
    expect(pathToAnchors(commits[0].path).anchors[0]).toHaveLength(2);
    // Deleting renumbers the survivors, so a stale selection would now
    // point at a different anchor than the user picked.
    expect(dep.selectedAnchors.size).toBe(0);
  });

  it('binds Delete and Backspace', () => {
    expect(deleteAnchorsAction.defaultBinding).toEqual([{ spec: {
      kind: 'key',
      key: ['Delete', 'Backspace'],
      phase: [{ channel: '*', phase: 'initial' }],
    }, opts: { id: 'deleteAnchors.key' } }]);
  });
});

describe('cutPathAtAnchor', () => {
  it('opens a closed subpath at the clicked anchor', () => {
    const { dep, commits } = depOverPath(triangle());
    immediate(cutPathAtAnchorAction).run(dep2(dep), { world: { x: 10, y: 0 } });
    expect(commits).toHaveLength(1);
    const decoded = pathToAnchors(commits[0].path);
    expect(decoded.closed[0]).toBe(false);
    // Cut rotates the ring so the cut anchor becomes the new start.
    expect(decoded.anchors[0][0].x).toBeCloseTo(10);
    expect(decoded.anchors[0][0].y).toBeCloseTo(0);
  });

  it('ignores a click that is not near any anchor', () => {
    const { dep, commits } = depOverPath(triangle());
    immediate(cutPathAtAnchorAction).run(dep2(dep), { world: { x: 500, y: 500 } });
    expect(commits).toHaveLength(0);
  });

  it('uses alt+shift so it cannot race insertPathAnchor on alt+click', () => {
    expect(cutPathAtAnchorAction.defaultBinding).toEqual([{ spec: {
      kind: 'click',
      mods: { alt: true, shift: true },
    }, opts: { id: 'cutPathAtAnchor.click' } }]);
  });
});

describe('areaSelectAnchors', () => {
  it('selects the anchors the band sweeps, live during the drag', () => {
    const { dep } = depOverPath(triangle());
    const handle = ongoing(areaSelectAnchorsAction).start(
      ctxWith({ editAnchors: dep }, { world: { x: -1, y: -1 } }),
      undefined,
    );
    handle.onMove?.(ctxWith({ editAnchors: dep }, { world: { x: 11, y: 1 } }));
    // Band covers (0,0) and (10,0) but not (10,10).
    expect([...dep.selectedAnchors].sort()).toEqual([0, 1]);
    expect(dep.marquee).not.toBeNull();
    handle.onEnd?.(ctxWith({ editAnchors: dep }), 'commit');
    expect(dep.marquee).toBeNull();
    expect([...dep.selectedAnchors].sort()).toEqual([0, 1]);
  });

  it('restores the prior selection and clears the band on cancel', () => {
    const { dep } = depOverPath(triangle(), [2]);
    const handle = ongoing(areaSelectAnchorsAction).start(
      ctxWith({ editAnchors: dep }, { world: { x: -1, y: -1 } }),
      undefined,
    );
    handle.onMove?.(ctxWith({ editAnchors: dep }, { world: { x: 11, y: 1 } }));
    handle.onEnd?.(ctxWith({ editAnchors: dep }), 'cancel');
    expect([...dep.selectedAnchors]).toEqual([2]);
    expect(dep.marquee).toBeNull();
  });

  it('replaces a selected mark, and gives it back on cancel', () => {
    const mark = { owner: 'x', id: 'm' } as never;
    const withMark = () => {
      const { dep } = depOverPath(triangle());
      let selectedMark: unknown = mark;
      Object.defineProperty(dep, 'selectedMark', { get: () => selectedMark });
      const setAnchors = dep.setSelectedAnchors.bind(dep);
      // As core's dep: a non-empty anchor selection clears the mark, and a mark clears the anchors.
      Object.assign(dep, {
        setSelectedAnchors: (next: Iterable<number>) => { const set = new Set(next); if (set.size > 0) selectedMark = null; setAnchors(set); },
        setSelectedMark: (next: unknown) => { if (next) setAnchors([]); selectedMark = next; },
      });
      return dep as typeof dep & { selectedMark: unknown };
    };
    const sweep = (dep: ReturnType<typeof withMark>, to: { x: number; y: number }, reason: 'commit' | 'cancel') => {
      const handle = ongoing(areaSelectAnchorsAction).start(ctxWith({ editAnchors: dep }, { world: { x: -1, y: -1 } }), undefined);
      handle.onMove?.(ctxWith({ editAnchors: dep }, { world: to }));
      handle.onEnd?.(ctxWith({ editAnchors: dep }), reason);
    };
    const empty = withMark();
    sweep(empty, { x: -5, y: -5 }, 'commit');
    expect(empty.selectedMark).toBeNull();
    const canceled = withMark();
    sweep(canceled, { x: 11, y: 1 }, 'cancel');
    expect(canceled.selectedMark).toBe(mark);
  });

  it('keeps the mark under an additive band that swept an anchor and pulled back off it', () => {
    const mark = { owner: 'x', id: 'm' } as never;
    const withMark = () => {
      const { dep } = depOverPath(triangle());
      let selectedMark: unknown = mark;
      Object.defineProperty(dep, 'selectedMark', { get: () => selectedMark });
      const setAnchors = dep.setSelectedAnchors.bind(dep);
      Object.assign(dep, {
        setSelectedAnchors: (next: Iterable<number>) => { const set = new Set(next); if (set.size > 0) selectedMark = null; setAnchors(set); },
        setSelectedMark: (next: unknown) => { if (next) setAnchors([]); selectedMark = next; },
      });
      return dep as typeof dep & { selectedMark: unknown };
    };
    const shift = { alt: false, ctrl: false, meta: false, shift: true };
    const none = { alt: false, ctrl: false, meta: false, shift: false };
    const sweep = (modifiers: typeof shift, reason: 'commit' | 'cancel') => {
      const dep = withMark();
      const handle = ongoing(areaSelectAnchorsAction).start(ctxWith({ editAnchors: dep }, { world: { x: -1, y: -1 }, modifiers }), undefined);
      handle.onMove?.(ctxWith({ editAnchors: dep }, { world: { x: 11, y: 1 } }));
      expect(dep.selectedMark).toBeNull();
      handle.onMove?.(ctxWith({ editAnchors: dep }, { world: { x: -5, y: -5 } }));
      handle.onEnd?.(ctxWith({ editAnchors: dep }), reason);
      return dep;
    };
    expect(sweep(shift, 'commit').selectedMark).toBe(mark);
    expect(sweep(none, 'commit').selectedMark).toBeNull();
    expect(sweep(shift, 'cancel').selectedMark).toBe(mark);
    expect(sweep(none, 'cancel').selectedMark).toBe(mark);
  });

  it('takes the band to where a release past the last move let go', () => {
    const { dep } = depOverPath(triangle());
    const handle = ongoing(areaSelectAnchorsAction).start(ctxWith({ editAnchors: dep }, { world: { x: -1, y: -1 } }), undefined);
    handle.onMove?.(ctxWith({ editAnchors: dep }, { world: { x: 5, y: 1 } }));
    expect([...dep.selectedAnchors]).toEqual([0]);
    handle.onEnd?.(ctxWith({ editAnchors: dep }, { world: { x: 11, y: 1 }, drag: {} as never }), 'commit');
    expect([...dep.selectedAnchors].sort()).toEqual([0, 1]);
    // An end with no drag carries no pointer, so it keeps the last frame.
    const b = depOverPath(triangle()).dep;
    const h2 = ongoing(areaSelectAnchorsAction).start(ctxWith({ editAnchors: b }, { world: { x: -1, y: -1 } }), undefined);
    h2.onMove?.(ctxWith({ editAnchors: b }, { world: { x: 5, y: 1 } }));
    h2.onEnd?.(ctxWith({ editAnchors: b }, { world: { x: 11, y: 1 } }), 'commit');
    expect([...b.selectedAnchors]).toEqual([0]);
  });

  it('adds to the existing selection when shift is held', () => {
    const { dep } = depOverPath(triangle(), [2]);
    const handle = ongoing(areaSelectAnchorsAction).start(
      ctxWith({ editAnchors: dep }, { world: { x: -1, y: -1 }, modifiers: { alt: false, ctrl: false, meta: false, shift: true } }),
      undefined,
    );
    handle.onMove?.(ctxWith({ editAnchors: dep }, { world: { x: 11, y: 1 } }));
    expect([...dep.selectedAnchors].sort()).toEqual([0, 1, 2]);
  });

  it('declines when no path is being edited, so areaSelect can take the drag', () => {
    const dep = makeEditAnchorsDep({ editingId: '' });
    const handle = ongoing(areaSelectAnchorsAction).start(ctxWith({ editAnchors: dep }), undefined);
    expect(handle).toEqual({});
  });
});

describe('areaSelect / areaSelectAnchors handoff', () => {
  const areaSelectDep = () => ({
    hitTestArea: vi.fn(() => []),
    getSelection: vi.fn(() => []),
    setSelection: vi.fn(),
  });

  it('areaSelect declines while a path is in edit mode', () => {
    const { dep } = depOverPath(triangle());
    const handle = ongoing(areaSelectAction).start(
      ctxWith({ areaSelect: areaSelectDep(), editAnchors: dep }),
      undefined,
    );
    expect(handle).toEqual({});
  });

  it('areaSelect still runs when nothing is being edited', () => {
    const dep = makeEditAnchorsDep({ editingId: '' });
    const handle = ongoing(areaSelectAction).start(
      ctxWith({ areaSelect: areaSelectDep(), editAnchors: dep }),
      undefined,
    );
    expect(handle.kind).toBe('marquee');
  });
});

describe('clearSelection / selectAnchor handoff', () => {
  it('selectAnchor takes the click while a path is in edit mode', () => {
    const { dep } = depOverPath(triangle());
    expect(selectAnchorAction.enabled?.(dep2(dep))).toBe(true);
    immediate(selectAnchorAction).run(dep2(dep), { world: { x: 10, y: 0 }, additive: false });
    expect([...dep.selectedAnchors]).toEqual([1]);
  });
});

describe('enabled gates (the non-modal fall-through)', () => {
  // Consumers without a mode registry get no eligibility filtering, so
  // these gates are the only thing stopping an anchor action from eating
  // a keystroke meant for its node-level twin.
  it('nudgeAnchors is disabled with no edit target', () => {
    const dep = makeEditAnchorsDep({ editingId: '' });
    expect(nudgeAnchorsUpAction.enabled?.(dep2(dep))).not.toBe(true);
  });

  it('nudgeAnchors is disabled while editing with no anchors selected', () => {
    const { dep } = depOverPath(triangle(), []);
    expect(nudgeAnchorsUpAction.enabled?.(dep2(dep))).not.toBe(true);
  });

  it('nudgeAnchors is enabled once anchors are selected', () => {
    const { dep } = depOverPath(triangle(), [0]);
    expect(nudgeAnchorsUpAction.enabled?.(dep2(dep))).toBe(true);
  });

  it('deleteAnchors follows the same gate', () => {
    const { dep: empty } = depOverPath(triangle(), []);
    expect(deleteAnchorsAction.enabled?.(dep2(empty))).not.toBe(true);
    const { dep: sel } = depOverPath(triangle(), [0]);
    expect(deleteAnchorsAction.enabled?.(dep2(sel))).toBe(true);
  });

  it('deleteAnchors is off for a selected mark its owner cannot delete', () => {
    const mark = { owner: 'ext', index: 0 };
    const node = { kind: 'mark' } as never;
    const over = (ext: object, store: object | undefined) => ({
      ...depOverPath(triangle(), []).dep,
      getNodeShape: () => node,
      selectedMark: mark,
      extensions: [{ id: 'ext', ...ext }] as never,
      ...(store ? { store: store as never } : {}),
    });
    const deleteMark = vi.fn();
    expect(deleteAnchorsAction.enabled?.(dep2(over({}, {})))).toBe(ActionDisabledReason.NotApplicable);
    expect(deleteAnchorsAction.enabled?.(dep2(over({ deleteMark }, undefined)))).toBe(ActionDisabledReason.NotApplicable);
    expect(deleteAnchorsAction.enabled?.(dep2(over({ deleteMark }, {})))).toBe(true);
  });

  it('cutPathAtAnchor needs an edit target and a point, not a selection', () => {
    const { dep } = depOverPath(triangle(), []);
    expect(cutPathAtAnchorAction.enabled?.(dep2(dep), { x: 10, y: 0 })).toBe(true);
    expect(cutPathAtAnchorAction.enabled?.(dep2(dep))).toBe(ActionDisabledReason.NotApplicable);
    expect(cutPathAtAnchorAction.enabled?.(dep2(makeEditAnchorsDep({ editingId: '' })), { x: 10, y: 0 })).not.toBe(true);
  });

  it('cutPathAtAnchor is off where its click would cut nothing', () => {
    const { dep } = depOverPath(triangle(), []);
    expect(cutPathAtAnchorAction.enabled?.(dep2(dep), { x: 10, y: 0 })).toBe(true);
    expect(cutPathAtAnchorAction.enabled?.(dep2(dep), { x: 500, y: 500 })).toBe(ActionDisabledReason.NotApplicable);
    const open = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).build();
    expect(cutPathAtAnchorAction.enabled?.(dep2(depOverPath(open).dep), { x: 10, y: 0 })).toBe(ActionDisabledReason.NotApplicable);
  });
});

describe('capability eligibility', () => {
  it('every anchor action gates on anchors.edit', () => {
    for (const a of [
      nudgeAnchorsUpAction,
      nudgeAnchorsRightAction,
      deleteAnchorsAction,
      cutPathAtAnchorAction,
      areaSelectAnchorsAction,
    ]) {
      expect(a.eligible, a.id).toEqual({ capability: 'anchors.edit' });
    }
  });
});

/** Wrap a dep in the deps bag shape immediate invokers receive. */
function dep2(dep: unknown) {
  return { editAnchors: dep } as never;
}
