import { pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { pathFromD, type PolygonPath } from '@weasel-js/geom';
import { TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid } from '@weasel-js/paint';
import { createPathEditHost } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import type { ActionTunings } from '@weasel-js/routing';
import { useState } from 'react';
import { FilletPanel } from './FilletPanel';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const FEATURES = [draw, pathTools.paths, pathTools.fillet];
// The command has no key of its own; this canvas gives it one.
const TUNE: ActionTunings = { cycleFillet: { bindings: [{ kind: 'key', key: 'k' }] } };
/** The tile's sharp right-hand corner. */
const OPENING = { id: 'tile', anchors: [2] };

/** A filled path whose anchors are cut by `corners`, one slot each. */
const cornered = (id: string, d: string, color: string, corners: PolygonPath['corners'], vertexColors?: number[]) =>
  pathNode(id, { ...pathFromD(d), corners }, { fill: { paint: solid(color) }, ...(vertexColors ? { vertexColors } : {}) });

const createLabScene = () => labScene([
  cornered('tile', 'M60 60 L220 60 L220 140 L160 200 L60 200 Z', '#7fb069', [
    null, { shape: 'round', radius: 24 }, null, { shape: 'bevel', radius: 18 }, { shape: 'scoop', radius: 20 },
  ]),
  cornered('petal', 'M280 60 C340 40 400 80 420 120 L400 220 C340 230 300 200 280 160 Z', '#d4a574', [
    null, { shape: 'squircle', radius: 26 },
  ]),
  cornered('prism', 'M120 260 L260 260 L190 380 Z', '#ffffff', [
    null, null, { shape: 'round', radius: 30 },
  ], [1, 0.3, 0.3, 1, 0.3, 0.6, 1, 1, 0.4, 0.9, 0.4, 1]),
], ['tile']);

function FilletTrial({ ctx }: PathTrial) {
  const scene = useTrialScene(ctx, createLabScene);
  // Held beside the canvas, so the panel can read which corners are selected.
  const [host] = useState(() => createPathEditHost());
  return (
    <>
      <TrialSceneCanvas features={FEATURES} scene={scene} trial={ctx.trial} pathEdit={host} defaultPathEdit={OPENING} tune={TUNE} />
      <FilletPanel scene={scene} selection={host} />
    </>
  );
}

export const FilletLabDemo = pathLab({ title: 'Fillet', Trial: FilletTrial });
