import { pathNode } from '@weasel-js/core';
import { move, pick } from '@weasel-js/editing/presets';
import { DEG_TO_RAD } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solidStroke } from '@weasel-js/paint';
import { createHandleSnapPreset } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { useLatest } from '@weasel-js/react';
import { useMemo } from 'react';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  snap: f.boolean(true).label('Snap handle angle'),
  step: f.enum('45', ['15', '30', '45', '90']).label('Step (degrees)'),
  tolerance: f.number(6).range(1, 20).step(1).suffix('°').label('Snap within'),
  opposite: f.boolean(true).label('Snap to opposite handle'),
});

/** Smooth anchors at the top, right, and left; the bottom one is a corner, its handles not in line. */
const BLOB = 'M240 80 C320 80 380 140 380 200 C380 260 330 300 240 320 C200 300 100 260 100 200 C100 140 160 80 240 80 Z';

const createLabScene = () => labScene([pathNode('path', BLOB, { stroke: solidStroke('#d4a574', 2) })], ['path']);

function HandleSnapTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  // Read on every move, so the preset, and with it the canvas's features, never rebuilds.
  const live = useLatest(ctx.config);
  const features = useMemo(() => [pick, move, pathTools.paths, createHandleSnapPreset(() => {
    const { snap, step, tolerance, opposite } = live.current;
    return snap ? { angleStep: Number(step) * DEG_TO_RAD, reachRad: tolerance * DEG_TO_RAD, opposite } : null;
  })], [live]);
  return <TrialSceneCanvas features={features} scene={scene} trial={ctx.trial} defaultPathEdit={{ id: 'path' }} />;
}

export const HandleSnapLabDemo = pathLab({ title: 'Handle snapping', config, Trial: HandleSnapTrial });
