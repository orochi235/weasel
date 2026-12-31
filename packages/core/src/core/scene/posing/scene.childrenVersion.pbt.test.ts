/**
 * Property test of what `Scene.childrenVersion` promises: over random edits of a tree with nodes deriving from others
 * and containers hugging their children, two equal answers mean every child reads as it did.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, timeoutFor } from '../../pbt.fixture';
import { definesFrame, effectivePose } from './effectivePose';
import { unionOfChildren } from '../nodeFields/kitRegistry';
import { createScene } from '../scene';
import type { RectPose } from '../types';
import type { NodeId } from '@weasel-js/routing';

const RUNS = 200;
const box = (x: number, y: number): RectPose => ({ x, y, width: 10, height: 10 });

/** From the first source's corner, ten units across: moves whenever that source does, as read from its own frame. */
const followFirst = (_node: unknown, deps: readonly ({ pose: RectPose } | undefined)[]): RectPose | null =>
  (deps[0] === undefined ? null : box(deps[0].pose.x, deps[0].pose.y));

/** Ten units across at the far corner of everything under its first source, at any depth: reads through
 *  `DerivedDep.children`, so it moves when a grandchild of its source does. */
const spanFirst = (_node: unknown, deps: readonly ({ pose: RectPose; children?: readonly unknown[] } | undefined)[]): RectPose | null => {
  type Dep = { pose: RectPose; children?: readonly (Dep | undefined)[] };
  let far = 0;
  const walk = (d: Dep | undefined): void => {
    if (d === undefined) return;
    far = Math.max(far, d.pose.x);
    for (const c of d.children ?? []) walk(c);
  };
  for (const c of (deps[0] as Dep | undefined)?.children ?? []) walk(c);
  return deps[0] === undefined ? null : box(far, far);
};

type Kind = 'group' | 'hug' | 'mark' | 'edge' | 'span';
interface Spec { kind: Kind; parent: number; of: number; x: number }
type Edit = { op: 'pose' | 'data' | 'preview' | 'clear' | 'scroll' | 'remove' | 'undo' | 'redo'; at: number; x: number } | { op: 'move'; at: number; to: number };

const spec: fc.Arbitrary<Spec> = fc.record({
  kind: fc.constantFrom<Kind>('group', 'group', 'hug', 'mark', 'edge', 'edge', 'span'), parent: fc.nat(), of: fc.nat(), x: fc.integer({ min: -50, max: 50 }),
});
const edit: fc.Arbitrary<Edit> = fc.oneof(
  { weight: 4, arbitrary: fc.record({ op: fc.constantFrom('pose' as const, 'pose' as const, 'data' as const, 'preview' as const, 'clear' as const, 'scroll' as const, 'undo' as const, 'redo' as const, 'remove' as const), at: fc.nat(), x: fc.integer({ min: -50, max: 50 }) }) },
  { weight: 1, arbitrary: fc.record({ op: fc.constant('move' as const), at: fc.nat(), to: fc.nat() }) },
);

function build(specs: readonly Spec[]) {
  const scene = createScene<{ n: number }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const ids: NodeId[] = [];
  const containers: (NodeId | null)[] = [null];
  for (const s of specs) {
    const parent = containers[s.parent % containers.length]!;
    const base = { layer: 'main' as const, pose: box(s.x, s.x), data: { n: 0 }, ...(parent === null ? {} : { parent }) };
    const id = s.kind === 'group' ? scene.add({ ...base, kind: 'group' })
      : s.kind === 'hug' ? scene.add({ ...base, kind: 'group', dependsOn: 'children', derivePose: unionOfChildren })
      : s.kind === 'mark' || ids.length === 0 ? scene.add({ ...base, kind: 'mark' })
      : s.kind === 'span' ? scene.add({ ...base, kind: 'mark', dependsOn: [ids[s.of % ids.length]!], derivePose: spanFirst as never })
      : scene.add({ ...base, kind: 'mark', dependsOn: [ids[s.of % ids.length]!], derivePose: followFirst as never });
    ids.push(id);
    if (s.kind === 'group' || s.kind === 'hug') containers.push(id);
  }
  return { scene, ids };
}

type Built = ReturnType<typeof build>;

function apply({ scene, ids }: Built, e: Edit): void {
  if (e.op === 'undo') { scene.undo(); return; }
  if (e.op === 'redo') { scene.redo(); return; }
  const id = ids[e.at % ids.length]!;
  const node = scene.get(id);
  if (node === undefined) return;
  if (e.op === 'pose') scene.setPose(id, box(e.x, e.x));
  else if (e.op === 'data') scene.update(id, { data: { n: e.x } });
  else if (e.op === 'preview') scene.overrides.set(id, { pose: box(e.x, e.x) });
  else if (e.op === 'clear') scene.overrides.clear(id);
  else if (e.op === 'scroll' && (e.x === 0 || definesFrame(node))) scene.scroll.set(id, e.x === 0 ? null : { x: e.x, y: 0 });
  else if (e.op === 'remove') scene.remove(id);
  else if (e.op === 'move') {
    const to = ids[e.to % ids.length]!;
    if (scene.get(to)?.kind === 'group' && to !== id && !scene.ancestorsOf(to).includes(id)) scene.move(id, to);
  }
}

/** Every child of `parent` as a reader finds it, in order. */
const childrenRead = ({ scene }: Built, parent: NodeId | null): string =>
  JSON.stringify((parent === null ? scene.roots : scene.childrenOf(parent)).map((id) => { const n = scene.get(id)!; return [id, effectivePose(scene, n), n.data]; }));

describe('childrenVersion over random edits', () => {
  it('never stands while a child reads otherwise', async () => {
    let stood = 0;
    let moved = 0;
    await fc.assert(fc.property(fc.array(spec, { minLength: 3, maxLength: 14 }), fc.array(edit, { minLength: 1, maxLength: 12 }), (specs, edits) => {
      const built = build(specs);
      const parents: (NodeId | null)[] = [null, ...built.ids];
      const look = () => new Map(parents.map((p) => [p, { version: built.scene.childrenVersion(p), read: childrenRead(built, p) }]));
      let before = look();
      for (const e of edits) {
        apply(built, e);
        const after = look();
        for (const [p, now] of after) {
          const was = before.get(p);
          if (was === undefined) continue;
          expect(now.version).toBeGreaterThanOrEqual(was.version);
          if (was.version === now.version) { expect(now.read, `${String(p)} after ${JSON.stringify(e)}`).toBe(was.read); stood++; } else moved++;
        }
        before = after;
      }
    }), runs(RUNS));
    // Both answers have to have come up, or the property held over nothing.
    expect(stood).toBeGreaterThan(1000);
    expect(moved).toBeGreaterThan(500);
  }, timeoutFor(RUNS, 20));
});

describe('changesSince over random edits', () => {
  it('names every node that reads otherwise, derivations reading children at any depth included', async () => {
    let named = 0;
    await fc.assert(fc.property(fc.array(spec, { minLength: 3, maxLength: 14 }), fc.array(edit, { minLength: 1, maxLength: 12 }), (specs, edits) => {
      const built = build(specs);
      const { scene, ids } = built;
      const read = () => new Map(ids.filter((id) => scene.get(id) !== undefined)
        .map((id) => { const n = scene.get(id)!; return [id, JSON.stringify([effectivePose(scene, n), n.data])]; }));
      let { token } = scene.changesSince();
      let before = read();
      for (const e of edits) {
        apply(built, e);
        const got = scene.changesSince(token);
        token = got.token;
        const after = read();
        if (got.ids !== 'unknown') {
          for (const [id, now] of after) {
            const was = before.get(id);
            if (was !== undefined && was !== now) {
              expect(got.ids.has(id), `${id} after ${JSON.stringify(e)}`).toBe(true);
              named++;
            }
          }
        }
        before = after;
      }
    }), runs(RUNS));
    expect(named).toBeGreaterThan(200);
  }, timeoutFor(RUNS, 20));
});
