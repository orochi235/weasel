import type { RectPose } from '@weasel-js/core';
import { withTransformsBaked } from '../geometry/bakeTransforms';
import { groupBoxAttrs } from '../meta/sceneMetaFields';
import { withSceneMeta } from '../meta/sceneMeta';
import { createFadeWalk } from '../unpack/draftFades';
import type { SvgDraftPose } from '../unpack/draftPose';
import { NO_TAKES } from '../unpack/draftTakes';
import { visitNode, type DraftWalk } from '../unpack/draftWalk';
import type { SvgGroupNode, SvgNode } from '../types';

/** Measure in draft order, reusing the imported extents of already measured child groups. */
export function measureGroupBoxes(): (group: SvgGroupNode, pose: RectPose) => SvgGroupNode {
  const known = new WeakMap<SvgNode, SvgDraftPose | null>();
  return (group, pose) => {
    const stated = withSceneMeta(group, groupBoxAttrs(pose, null, null));
    let content: SvgDraftPose | null = null;
    let fallback: SvgDraftPose | null = null;
    let count = 0;
    const nextId = () => String(count++);
    const fades = createFadeWalk(undefined);
    const drafts: DraftWalk<unknown>['drafts'] = [];
    const walk: DraftWalk<unknown> = {
      drafts, nextId, fades, options: {},
      pushLeaf: (source, parentId, read) => {
        const { pose: at, data } = read();
        drafts.push({ kind: 'mark', id: nextId(), parentId, pose: at, data, ...(source.hidden ? { hidden: true } : {}) });
        return at;
      },
      measure: {
        known,
        bake: (n) => withTransformsBaked([n])[0]!,
        group(n, measured, implicit) {
          if (n.id !== group.id) return;
          content = measured;
          fallback = implicit;
        },
      },
    };
    const imported = visitNode(walk, stated, null, 1, NO_TAKES);
    const written = withSceneMeta(group, groupBoxAttrs(pose, content, fallback));
    known.set(written, imported);
    return written;
  };
}
