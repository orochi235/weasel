import { pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { ellipsePath } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid, solidStroke } from '@weasel-js/paint';
import { useReachTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import type { ActionTunings } from '@weasel-js/routing';
import { icon } from '../icons.gen';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  reach: f.number(6).range(2, 20).step(1).suffix('px').label('Click reach'),
});

const FEATURES = [draw, pathTools.paths, pathTools.reach];
// The command has no key of its own; this canvas gives it one.
const TUNE: ActionTunings = { reachToMeet: { bindings: [{ kind: 'key', key: 'e' }] } };

const createLabScene = () => labScene([
  pathNode('wall', 'M520 60 V440', { stroke: solidStroke('#7fb069', 2) }),
  pathNode('ring', ellipsePath({ x: 600, y: 180, width: 140, height: 140 }), {
    fill: { paint: solid('#a48bd433') }, stroke: solidStroke('#a48bd4', 2),
  }),
  pathNode('short', 'M120 120 H220', { stroke: solidStroke('#d4a574', 2) }),
  pathNode('slant', 'M140 200 L260 230', { stroke: solidStroke('#d4a574', 2) }),
  pathNode('hook', 'M100 380 C120 320 180 300 240 300', { stroke: solidStroke('#d4a574', 2) }),
]);

function ReachTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const reach = useReachTool({ radiusPx: ctx.config.reach });
  return (
    <TrialSceneCanvas
      features={FEATURES} tools={{ reach }} scene={scene} trial={ctx.trial} selection={{ mode: 'multiple' }} tune={TUNE}
    />
  );
}

export const ReachLabDemo = pathLab({
  title: 'Reach',
  config,
  tools: [{ id: 'reach', label: 'Reach', icon: icon('path-tools:reach') }],
  initial: 'reach',
  Trial: ReachTrial,
});
