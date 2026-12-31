import { asNodeId, pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import type { PathConstraint, PathConstraintKind } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid, solidStroke } from '@weasel-js/paint';
import { CONSTRAINT_KIND_LABELS, constraintConflictsOf, constraintsOf } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import type { ActionTunings } from '@weasel-js/routing';
import { useMemo, useSyncExternalStore } from 'react';
import s from './PathConstraintsLabDemo.module.css';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const KINDS = (Object.keys(CONSTRAINT_KIND_LABELS) as PathConstraintKind[]).map((value) => ({ value, label: CONSTRAINT_KIND_LABELS[value] }));

const config = f.schema({
  kind: f.enum<PathConstraintKind>('perpendicular', KINDS).label('C adds'),
  length: f.number(160).range(20, 400).step(10).suffix('px').label('Length').showIf({ path: 'kind', is: 'length' }),
});

const FEATURES = [draw, pathTools.paths, pathTools.constraints];

/** A parallelogram standing on its bottom edge, corners 0 to 1, with corner 0 fixed. */
const CONSTRAINTS: PathConstraint[] = [
  { kind: 'parallel', segments: [[0, 1], [3, 2]] },
  { kind: 'parallel', segments: [[1, 2], [0, 3]] },
  { kind: 'horizontal', segment: [0, 1] },
  { kind: 'fixed', anchor: 0 },
];

const createLabScene = () => labScene([
  pathNode('shape', 'M140 300 L340 300 L420 140 L220 140 Z', {
    fill: { paint: solid('#e8dcc4') }, stroke: solidStroke('#5a4632', 2), constraints: CONSTRAINTS,
  }),
], ['shape']);

function describeStatus(scene: ReturnType<typeof createLabScene>): string {
  const node = scene.get(asNodeId('shape'));
  if (!node) return 'The shape is gone.';
  const constraints = constraintsOf(node.data);
  const broken = constraintConflictsOf(node);
  const count = `${constraints.length} constraint${constraints.length === 1 ? '' : 's'}`;
  if (broken.length === 0) return `${count}, all holding.`;
  return `${count}. In conflict: ${broken.map((i) => CONSTRAINT_KIND_LABELS[constraints[i].kind]).join(', ')}.`;
}

function ConstraintsTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const { kind, length } = ctx.config;
  const tune = useMemo<ActionTunings>(() => ({
    constrainAnchors: {
      params: kind === 'length' ? { kind, length } : { kind },
      bindings: [{ kind: 'key', key: 'c' }],
    },
    unconstrainAnchors: { bindings: [{ kind: 'key', key: 'c', mods: { shift: true } }] },
  }), [kind, length]);
  useSyncExternalStore(scene.subscribe, scene.getVersion);

  return (
    <>
      <TrialSceneCanvas features={FEATURES} scene={scene} trial={ctx.trial} defaultPathEdit={{ id: 'shape' }} tune={tune} />
      <p className={s.status} role="status">{describeStatus(scene)}</p>
    </>
  );
}

export const PathConstraintsLabDemo = pathLab({ title: 'Path constraints', config, Trial: ConstraintsTrial });
