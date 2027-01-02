/** An insert whose destination changes during the drag. */
import { describe, expect, it } from 'vitest';
import { translate } from '@weasel-js/geom';
import type { InvocationCtx } from '@weasel-js/routing';
import { createScene, OUTPUT_GRID_KEY } from '@weasel-js/core/engine';
import type { InsertDep, RectPose, SnapBegin } from '@weasel-js/core/engine';
import { insertSite, type NodeId } from '@weasel-js/core';
import { snapSessionDepForTests as sessionDep } from '@weasel-js/core/test-seams';
import { insertAction } from './action';

const pose = (x: number): RectPose => ({ x, y: 0, width: 500, height: 500 });

function rig() {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    doc: { [OUTPUT_GRID_KEY]: { pitch: 10, origin: { x: 0, y: 0 } } },
    quantize: { stored: ({ pose: p }) => ({ pose: { ...p, x: Math.round(p.x / 10) * 10 } }) },
  });
  const group = (x: number) => scene.add({
    kind: 'group', layer: 'main', pose: pose(x), data: {}, copiesFromPose: (p) => [translate(p.x, 0)],
  });
  const a = group(103);
  const b = group(206);
  let into: string | null = a;
  let refused: string | null = null;
  const canDropInto = (parent: string) => parent !== refused;
  const landed: Array<NodeId | null> = [];
  const site = (at?: { x: number; y: number }) => insertSite(scene as never, { at, into, canDropInto });
  const insert: InsertDep = {
    commit: (_bounds, _extras, ends) => { landed.push(site(ends?.site).parent); return 'n' as NodeId; },
    peek: (bounds, _extras, ends) => {
      const at = site(ends?.site);
      return { kind: 'mark', parent: at.parent, layer: at.layer, data: {}, pose: at.local({ ...bounds }) };
    },
  };
  const begun: SnapBegin[] = [];
  const inner = sessionDep(scene as never, []);
  const deps = {
    scene, insert, canDropInto, insertInto: { get: () => into },
    snap: { begin: (req: SnapBegin) => { begun.push(req); return inner.begin(req); } },
  };
  const at = (x: number, y: number) => ({
    world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps,
  }) as unknown as InvocationCtx;
  if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const handle = insertAction.invoker.start(at(301, 10), { params: { kind: 'rect' } });
  handle.onMove!(at(341, 50));
  return {
    scene, a, b, at, handle, landed, begun,
    enter: (id: string | null) => { into = id; },
    refuse: (id: string) => { refused = id; },
  };
}

type Rig = ReturnType<typeof rig>;

describe('insert: the container changing mid-drag', () => {
  it.each<[string, (r: Rig) => void, (r: Rig) => NodeId | null]>([
    ['another group', (r) => r.enter(r.b), (r) => r.b],
    ['none', (r) => r.enter(null), () => null],
    ['a deleted group', (r) => r.scene.remove(r.a), () => null],
    ['a group that stops taking children', (r) => r.refuse(r.a), () => null],
  ])('to %s: the preview and the snap follow to where the node lands', (_name, change, lands) => {
    const r = rig();
    change(r);
    const parent = lands(r);
    r.handle.onMove!(r.at(342, 51));
    const x = parent === null ? 0 : r.scene.get(parent)!.pose.x;
    const preview = r.handle.overlay!() as { copyLevels?: unknown[][]; lands?: { x: number } };
    expect(preview.copyLevels).toEqual(parent === null ? undefined : [[translate(x, 0)]]);
    // The grid rounds the x stored under the container.
    expect(preview.lands?.x).toBeCloseTo(x + Math.round((301 - x) / 10) * 10, 9);
    expect(r.begun.at(-1)!.parent).toBe(parent ?? undefined);
    r.handle.onEnd!(r.at(342, 51), 'commit');
    expect(r.landed).toEqual([parent]);
  });

  it('snaps the end again in the container it commits into when only the container changed', () => {
    const r = rig();
    r.enter(r.b);
    r.handle.onEnd!(r.at(341, 50), 'commit');
    expect(r.begun.at(-1)!.parent).toBe(r.b);
    expect(r.landed).toEqual([r.b]);
  });
});
