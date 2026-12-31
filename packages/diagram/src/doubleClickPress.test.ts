import { describe, expect, it, vi } from 'vitest';
import { commitOps, createScene, type RectPose } from '@weasel-js/core';
import type { Action, ActionDeps } from '@weasel-js/routing';
import { CONTAINER_STENCILS, containerBuild } from './containers/containerStencils';
import { createEditContainerTitleAction } from './containers/containerTitle';
import { withDiagramRegistry } from './edge';
import { createEditEdgeLabelAction } from './edgeLabel';
import { createRenameClusterContribution } from './effect/renameClusterAction';
import type { ReorderSource } from './effect/editorReorder';
import { createFollowOffPageAction } from './offPage/follow';
import { offPageTagSpecs } from './offPage/tag';

const PRESS = { x: 10, y: 10 };
const RELEASE = { x: 13, y: 10 };

/** Runs `action` as the dispatcher does a double-click pressed at `PRESS` and let go at `RELEASE`. */
function doubleClick(action: Action, deps: ActionDeps): void {
  if (action.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
  expect(action.enabled!(deps, PRESS)).toBe(true);
  expect(action.enabled!(deps, RELEASE)).not.toBe(true);
  action.invoker.run(deps, { world: RELEASE, press: PRESS });
}

const scene = () => createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
/** `id` under the press and nothing under the release. */
const depsOf = (over: ReturnType<typeof scene>, id: string) =>
  ({ scene: over, nodeAtPoint: (at: { x: number }) => (at.x === PRESS.x ? id : null) }) as unknown as ActionDeps;

function connected() {
  const s = scene();
  for (const [id, x] of [['a', 0], ['b', 300]] as const) {
    s.add({ id: id as never, kind: 'mark', layer: 'main', pose: { x, y: 0, width: 100, height: 40 }, data: { diagram: {} } });
  }
  s.add({
    id: 'e' as never, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, dependsOn: ['a', 'b'] as never,
    data: { diagram: { from: {}, to: {}, offPage: { ref: 'A', from: 'p1', to: 'p2' } } },
  });
  return s;
}

describe('a double-click pressed on its target and let go just off it', () => {
  it('renames the cluster it pressed', () => {
    const source = {
      doc: { pipeline: { stages: [{ id: 's', title: 's' }], wires: [], clusters: [{ id: 'c', label: 'C', members: ['s'] }] }, places: {} },
      boxOf: (id: string) => (id === 'c' ? { x: 0, y: 0, width: 12, height: 40 } : { x: 0, y: 30, width: 12, height: 10 }),
    } as unknown as ReorderSource;
    const rename = vi.fn();
    doubleClick(createRenameClusterContribution(() => source, rename).actions![0]!, {} as ActionDeps);
    expect(rename).toHaveBeenCalledExactlyOnceWith('c');
  });

  it('edits the label of the connector it pressed', () => {
    const commit = vi.fn();
    doubleClick(createEditEdgeLabelAction({ commit }), depsOf(connected(), 'e'));
    expect(commit).toHaveBeenCalledExactlyOnceWith('e', expect.objectContaining({ world: PRESS }));
  });

  it('follows the off-page tag it pressed', () => {
    const s = connected();
    const [tag] = offPageTagSpecs('e', { ref: 'A', from: 'p1', to: 'p2' }, [], { layer: 'main', style: { fontFamily: 'serif', fontSize: 10 }, fill: '#000', background: '#fff' });
    s.add(tag as never);
    const follow = vi.fn();
    doubleClick(createFollowOffPageAction({ follow }), depsOf(s, tag!.id as string));
    expect(follow).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ node: 'b', page: 'p2' }), expect.objectContaining({ world: PRESS }));
  });

  it('passes when the resolved press misses the region header', () => {
    const s = scene();
    const built = containerBuild(CONTAINER_STENCILS[0]!, { x: 0, y: 0, width: 300, height: 200 }, { layer: 'main', newId: () => 'region' });
    commitOps({ scene: s } as unknown as ActionDeps, built.ops, 'Insert');
    const deps = depsOf(s, built.id);
    const commit = vi.fn();
    const action = createEditContainerTitleAction(commit);
    expect(action.enabled!(deps, PRESS)).toBe(true);
    if (action.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
    expect(action.invoker.run(deps, { world: PRESS, press: { x: PRESS.x, y: 100 } })).toBe('pass');
    expect(commit).not.toHaveBeenCalled();
  });

  it('edits the title of the region it pressed', () => {
    const s = scene();
    let n = 0;
    const built = containerBuild(CONTAINER_STENCILS[0]!, { x: 0, y: 0, width: 300, height: 200 }, { layer: 'main', newId: () => `n${n++}` });
    commitOps({ scene: s } as unknown as ActionDeps, built.ops, 'Insert');
    const commit = vi.fn();
    doubleClick(createEditContainerTitleAction(commit), depsOf(s, built.id));
    expect(commit).toHaveBeenCalledExactlyOnceWith(built.id);
  });
});
