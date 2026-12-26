import { describe, it, expect } from 'vitest';
import type { ActionDeps } from '@weasel-js/routing';
import type { Rect } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/core';
import { IDENTITY_POSE_COMPOSITION, createScene, insertPreviewExtent, isInsertPreviewDrawn } from '@weasel-js/core/engine';
import { gridSnapSourceForTests as gridSource, snapSessionDepForTests as sessionDep } from '@weasel-js/core/test-seams';
import type { InsertDep, SnapDep } from '@weasel-js/core/engine';
import { placeAction } from './placeAction';

function makeInsertDep(): InsertDep & { calls: Array<{ bounds: unknown; extras: Record<string, unknown> }> } {
  const calls: Array<{ bounds: unknown; extras: Record<string, unknown> }> = [];
  return {
    calls,
    commit(bounds, extras) {
      calls.push({ bounds: { ...bounds }, extras: extras as Record<string, unknown> });
      return 'new' as NodeId;
    },
  };
}

function makeSelection(ids: string[]) {
  let sel = [...ids];
  return { get: () => sel, clear: () => { sel = []; }, set: (next: string[]) => { sel = [...next]; } };
}

/** A click as the dispatcher hands one to an immediate action: the binding's
 *  params with the click's world and press points laid under them. */
function click(params: Record<string, unknown>, deps: Partial<ActionDeps>, at = { x: 100, y: 50 }) {
  if (placeAction.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
  placeAction.invoker.run(deps as ActionDeps, { world: { x: at.x, y: at.y }, press: { x: at.x, y: at.y }, ...params });
}

describe('placeAction — a minimum size', () => {
  it('places a node no smaller than the binding\'s minSize, centered on the click', () => {
    const insert = makeInsertDep();
    const minSize = { width: 48, height: 30 };
    click({ kind: 'sticky', size: { width: 40, height: 40 }, minSize }, { insert });
    expect(insert.calls[0].bounds).toEqual({ x: 76, y: 30, width: 48, height: 40 });
    expect(insert.calls[0].extras.minSize).toEqual(minSize);
  });
});

describe('placeAction', () => {
  it('commits a node of the binding\'s kind and size, centered on the click', () => {
    const insert = makeInsertDep();
    click({ kind: 'sticky', size: { width: 40, height: 20 } }, { insert });
    expect(insert.calls).toHaveLength(1);
    expect(insert.calls[0].bounds).toEqual({ x: 80, y: 40, width: 40, height: 20 });
    expect(insert.calls[0].extras.kind).toBe('sticky');
  });

  it('hands the binding\'s params on as extras, and none of the click\'s', () => {
    const insert = makeInsertDep();
    click({ kind: 'sticky', size: { width: 40, height: 20 }, padding: 4 }, { insert });
    expect(insert.calls[0].extras).toEqual({ kind: 'sticky', originMode: 'center', padding: 4 });
  });

  it('fits a polygon or star inside its size, unturned, centered on the click', () => {
    const insert = makeInsertDep();
    click({ kind: 'polygon', sides: 6, size: { width: 100, height: 60 } }, { insert });
    click({ kind: 'star', size: { width: 40, height: 80 }, rotation: 1 }, { insert });
    expect(insert.calls[0].extras).toMatchObject({ kind: 'polygon', center: { x: 100, y: 50 }, radius: 30, rotation: 0 });
    expect(insert.calls[1].extras).toMatchObject({ kind: 'star', center: { x: 100, y: 50 }, outerRadius: 20, rotation: 1 });
  });

  it('places no pencil stroke without samples where the dep declines one, and keeps the selection', () => {
    const insert = makeInsertDep();
    const commit = insert.commit.bind(insert);
    insert.commit = (bounds, extras, ends, select) =>
      (isInsertPreviewDrawn(insertPreviewExtent({ shape: extras.kind, bounds, extras })) ? commit(bounds, extras, ends, select) : null);
    const operands = makeSelection(['a']);
    click({ kind: 'pencil', size: { width: 40, height: 20 } }, { insert, operands } as never);
    expect(insert.calls).toHaveLength(0);
    expect(operands.get()).toEqual(['a']);
  });

  it('judges the size asked before a minimum floors it', () => {
    const insert = makeInsertDep();
    const minSize = { width: 20, height: 20 };
    click({ kind: 'rect', size: { width: 0, height: 40 }, minSize }, { insert });
    click({ kind: 'rect', size: { width: -10, height: 40 }, minSize }, { insert });
    expect(insert.calls).toHaveLength(0);
  });

  it('places an axis-aligned line, but not a line of no length or a negative side', () => {
    const insert = makeInsertDep();
    click({ kind: 'line', size: { width: 100, height: 0 } }, { insert });
    expect(insert.calls).toHaveLength(1);
    expect(insert.calls[0].extras).toMatchObject({ kind: 'line', a: { y: 50 }, b: { y: 50 } });
    click({ kind: 'line', size: { width: 0, height: 0 } }, { insert });
    click({ kind: 'line', size: { width: -100, height: 10 } }, { insert });
    expect(insert.calls).toHaveLength(1);
  });

  it('neither floors a line to a minimum nor keeps one on it, as a drag of one does not', () => {
    const insert = makeInsertDep();
    click({ kind: 'line', size: { width: 20, height: 20 }, minSize: { width: 40, height: 30 } }, { insert });
    expect(insert.calls[0].bounds).toEqual({ x: 90, y: 40, width: 20, height: 20 });
    expect(insert.calls[0].extras.minSize).toBeUndefined();
  });

  it('places nothing for an infinite size, asked or from minSize', () => {
    const insert = makeInsertDep();
    click({ kind: 'sticky', size: { width: Infinity, height: 20 } }, { insert });
    click({ kind: 'sticky', size: { width: 40, height: 20 }, minSize: { width: 0, height: Infinity } }, { insert });
    expect(insert.calls).toHaveLength(0);
  });

  it('leaves the click\'s client point, hit body, and view out of the extras', () => {
    const insert = makeInsertDep();
    click({
      kind: 'sticky', size: { width: 40, height: 20 },
      clientX: 3, clientY: 4, bodyTarget: { id: 'a' }, bodyKind: 'node', viewId: 'v', affordance: null,
    }, { insert });
    expect(insert.calls[0].extras).toEqual({ kind: 'sticky', originMode: 'center' });
  });

  it('hands the style its params carry on as extras.style, as a drag does', () => {
    const insert = makeInsertDep();
    const fill = { kind: 'solid', color: '#123456' };
    click({ kind: 'rect', size: { width: 40, height: 20 }, fill, strokeWidth: 3 }, { insert });
    expect(insert.calls[0].extras.style).toEqual({ fill, strokeWidth: 3 });
  });

  it('snaps the center through the snap dep', () => {
    const insert = makeInsertDep();
    const snap: SnapDep = sessionDep(createScene({ systemLayers: [{ id: 'main' }] }) as never, [gridSource(25)]);
    click({ kind: 'sticky', size: { width: 40, height: 20 } }, { insert, snap }, { x: 103, y: 48 });
    expect(insert.calls[0].bounds).toEqual({ x: 80, y: 40, width: 40, height: 20 });
  });

  it('tells the dep to pick its container at the click, where the snap was scoped, not where the center snapped to', () => {
    let site: unknown;
    const insert: InsertDep = { commit: (_b, _e, ends) => { site = ends?.site; return 'n' as NodeId; } };
    const snap: SnapDep = sessionDep(createScene({ systemLayers: [{ id: 'main' }] }) as never, [gridSource(25)]);
    click({ kind: 'sticky', size: { width: 40, height: 20 } }, { insert, snap }, { x: 103, y: 48 });
    expect(site).toEqual({ x: 103, y: 48 });
  });

  it('tells the snap session the container the node lands in', () => {
    const scene = createScene<object, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const g = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } }) as string;
    const told: Array<string | undefined> = [];
    const spy = { id: 'spy', roles: ['pointer'], *collect(q: { parent?: string }) { told.push(q.parent); } };
    const snap: SnapDep = sessionDep(scene as never, [spy as never]);
    click({ kind: 'sticky', size: { width: 40, height: 20 } }, { insert: makeInsertDep(), snap, scene, insertInto: { get: () => g } } as never);
    expect(told).toEqual([g]);
  });

  it('leaves the center on the click while Ctrl suspends snapping, and keeps the click\'s modifiers out of the extras', () => {
    const insert = makeInsertDep();
    const snap: SnapDep = sessionDep(createScene({ systemLayers: [{ id: 'main' }] }) as never, [gridSource(25)]);
    const mods = { alt: false, ctrl: true, meta: false, shift: false };
    click({ kind: 'sticky', size: { width: 40, height: 20 }, mods }, { insert, snap }, { x: 103, y: 48 });
    expect(insert.calls[0].bounds).toEqual({ x: 83, y: 38, width: 40, height: 20 });
    expect(insert.calls[0].extras).toEqual({ kind: 'sticky', originMode: 'center' });
    expect(placeAction.modifierRoles).toHaveProperty(['snap.suspend']);
  });

  it('places nothing with no size, which a click cannot draw', () => {
    const insert = makeInsertDep();
    click({ kind: 'rect' }, { insert });
    expect(insert.calls).toEqual([]);
  });

  it('clears the selection, as starting a drawn insert does', () => {
    const insert = makeInsertDep();
    const selection = makeSelection(['a']);
    click({ kind: 'rect', size: { width: 10, height: 10 } }, { insert, operands: selection } as never);
    expect(selection.get()).toEqual([]);
  });

  it('puts the selection back when the insert dep places nothing', () => {
    const insert: InsertDep = { commit: () => null };
    const selection = makeSelection(['a']);
    click({ kind: 'rect', size: { width: 10, height: 10 } }, { insert, operands: selection } as never);
    expect(selection.get()).toEqual(['a']);
  });

  it('puts the selection back and closes the snap session when the insert dep throws', () => {
    const insert: InsertDep = { commit: () => { throw new Error('factory'); } };
    const selection = makeSelection(['a']);
    let open = 0;
    const snap = { begin: () => { open++; return { at: (p: unknown) => ({ point: p, held: false, marks: [] }), end: () => { open--; } }; } };
    expect(() => click({ kind: 'rect', size: { width: 10, height: 10 } }, { insert, operands: selection, snap } as never)).toThrow('factory');
    expect(selection.get()).toEqual(['a']);
    expect(open).toBe(0);
  });

  it('puts the selection back and closes the snap session when the snap throws', () => {
    const selection = makeSelection(['a']);
    let open = 0;
    const snap = { begin: () => { open++; return { at: () => { throw new Error('snap'); }, end: () => { open--; } }; } };
    expect(() => click({ kind: 'rect', size: { width: 10, height: 10 } }, { insert: makeInsertDep(), operands: selection, snap } as never)).toThrow('snap');
    expect(selection.get()).toEqual(['a']);
    expect(open).toBe(0);
  });

  it('suspends snapping on whatever key the dispatcher resolved snap.suspend to, and keeps the roles out of the extras', () => {
    const insert = makeInsertDep();
    const snap: SnapDep = sessionDep(createScene({ systemLayers: [{ id: 'main' }] }) as never, [gridSource(25)]);
    const mods = { alt: true, ctrl: false, meta: false, shift: false };
    const roles = { 'snap.suspend': true, 'snap.constrain': false };
    click({ kind: 'sticky', size: { width: 40, height: 20 }, mods, roles }, { insert, snap }, { x: 103, y: 48 });
    expect(insert.calls[0].bounds).toEqual({ x: 83, y: 38, width: 40, height: 20 });
    expect(insert.calls[0].extras).toEqual({ kind: 'sticky', originMode: 'center' });
  });
});

describe('placeAction — a built-in kind\'s extras, as a drag out from the click makes them', () => {
  const size = { width: 40, height: 20 };

  it('hands a rect only its kind and style, not its style params at the top level', () => {
    const insert = makeInsertDep();
    const fill = { kind: 'solid', color: '#123456' };
    click({ kind: 'rect', size, fill }, { insert });
    expect(insert.calls[0].extras).toEqual({ kind: 'rect', style: { fill } });
  });

  it('gives a line its two ends', () => {
    const insert = makeInsertDep();
    click({ kind: 'line', size }, { insert });
    expect(insert.calls[0].extras).toEqual({ kind: 'line', a: { x: 80, y: 40 }, b: { x: 120, y: 60 } });
  });

  it('gives a polygon a numeric side count, a center, a radius that fits the size, and no turn', () => {
    const insert = makeInsertDep();
    click({ kind: 'polygon', size, sides: '5' }, { insert });
    expect(insert.calls[0].extras).toMatchObject({ kind: 'polygon', sides: 5, center: { x: 100, y: 50 }, radius: 10, rotation: 0 });
  });
});

describe('placeAction — a radial shape\'s minimum', () => {
  it.each([{ kind: 'polygon', sides: 3 }, { kind: 'polygon', sides: 6, rotation: 0.3 }, { kind: 'star' }])(
    'holds %o, as placed, to it about the click', (params) => {
      for (const minSize of [{ width: 48, height: 48 }, { width: 80, height: 20 }]) {
        const insert = makeInsertDep();
        click({ ...params, size: { width: 20, height: 20 }, minSize }, { insert });
        const { extras } = insert.calls[0]!;
        const bounds = insert.calls[0]!.bounds as Rect;
        const made = insertPreviewExtent({ shape: params.kind, bounds, extras }).bounds;
        expect(Math.min(made.width / minSize.width, made.height / minSize.height)).toBeCloseTo(1, 5);
        expect(extras).toMatchObject({ center: { x: 100, y: 50 }, rotation: params.rotation ?? 0 });
        expect(made.width).toBeLessThanOrEqual(bounds.width + 1e-4);
        expect(made.height).toBeLessThanOrEqual(bounds.height + 1e-4);
      }
    },
  );
});

describe('placeAction — a click that drifts', () => {
  it('places at the press, not the release', () => {
    const insert = makeInsertDep();
    if (placeAction.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
    placeAction.invoker.run({ insert } as unknown as ActionDeps, { kind: 'sticky', size: { width: 40, height: 20 }, world: { x: 104, y: 53 }, press: { x: 100, y: 50 } });
    expect(insert.calls[0].bounds).toEqual({ x: 80, y: 40, width: 40, height: 20 });
  });
});
