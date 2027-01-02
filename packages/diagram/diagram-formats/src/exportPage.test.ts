import { pageRunOf, placedPagesOf } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { describe, expect, it } from 'vitest';
import { exportPageOf } from './exportPage';
import { pagedDocScene } from './testing/docScene';

describe('exportPageOf a node kept in the page run', () => {
  it('answers from the node’s own box, not from the run spanning every page', () => {
    const scene = pagedDocScene([]);
    const run = pageRunOf(scene)!;
    const id = scene.untracked(() => scene.add({ parent: run, layer: 'main', pose: { x: 1500, y: 300, width: 80, height: 40 } } as never));
    expect(scene.get(id)!.parent).toBe(run);
    expect(exportPageOf(scene, placedPagesOf(scene), id as NodeId)).toBe('p2');
  });
});
