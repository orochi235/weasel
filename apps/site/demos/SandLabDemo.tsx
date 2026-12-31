import { pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { polygonFromPoints, polylineFromPoints } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid, solidStroke } from '@weasel-js/paint';
import { usePathEditMode, useSandTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { useLatest } from '@weasel-js/react';
import { useMemo } from 'react';
import { icon } from '../icons.gen';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  radiusPx: f.number(16).range(4, 60).step(1).suffix('px').label('Brush radius'),
  tolerance: f.number(1).range(0.1, 20).step(0.1).label('Tolerance'),
});

const FEATURES = [draw, pathTools.paths, pathTools.sand];

export const SEEDED_PATH_ID = 'scribble';

/** A loop sampled every couple of units as straight segments, the way a pencil records one: almost every anchor is redundant. */
const scribble = () => polylineFromPoints(Array.from({ length: 241 }, (_, i) => {
  const t = (i / 240) * Math.PI * 2.4;
  return { x: 60 + i * 1.5 + 30 * Math.sin(t * 2), y: 150 + 70 * Math.sin(t) + 25 * Math.cos(t * 3) };
}));

/** A ring of square teeth, whose corners a deleting brush would erase and a simplifying one keeps. */
const cog = () => polygonFromPoints(Array.from({ length: 12 }, (_, k) => {
  const step = Math.PI / 6;
  const at = (r: number, turn: number) => ({ x: 520 + r * Math.cos((k + turn) * step), y: 340 + r * Math.sin((k + turn) * step) });
  return [at(70, 0), at(70, 0.25), at(70, 0.5), at(84, 0.5), at(84, 0.75), at(70, 0.75)];
}).flat());

const createLabScene = () => labScene([
  pathNode(SEEDED_PATH_ID, scribble(), { stroke: solidStroke('#d9480f', 3) }),
  pathNode('cog', cog(), { fill: { paint: solid('#e0a458') }, stroke: solidStroke('#1a130d', 2) }),
], [SEEDED_PATH_ID]);

function SandTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  // Path edit as a mode, which is what makes Sand usable there and Escape return to Anchors. Unjournaled, so each stroke is an undo step.
  const { modes, pathEdit } = usePathEditMode(scene, { id: SEEDED_PATH_ID, journalSoftModes: () => false });
  const sand = useSandTool();
  // Read on every call, so a change in the panel reaches a stroke already under way.
  const live = useLatest(ctx.config);
  const tune = useMemo(() => ({ sand: { params: () => live.current } }), [live]);
  return (
    <TrialSceneCanvas
      features={FEATURES} tools={{ sand }} scene={scene} trial={ctx.trial}
      modes={modes} pathEdit={pathEdit} defaultPathEdit={{ id: SEEDED_PATH_ID }} tune={tune}
    />
  );
}

export const SandLabDemo = pathLab({
  title: 'Sand',
  config,
  tools: [
    { id: 'anchors', label: 'Anchors', icon: icon('core:anchors') },
    { id: 'sand', label: 'Sand', icon: icon('core:sand') },
  ],
  initial: 'sand',
  Trial: SandTrial,
});
