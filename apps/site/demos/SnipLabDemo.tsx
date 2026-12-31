import { pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { ellipsePath } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid, solidStroke } from '@weasel-js/paint';
import { useSnipTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { icon } from '../icons.gen';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  reach: f.number(6).range(2, 20).step(1).suffix('px').label('Click reach'),
});

const FEATURES = [draw, pathTools.paths, pathTools.snip];

const createLabScene = () => labScene([
  pathNode('left', 'M200 80 V400', { stroke: solidStroke('#7fb069', 2) }),
  pathNode('right', 'M320 80 V400', { stroke: solidStroke('#7fb069', 2) }),
  pathNode('top', 'M80 160 H440', { stroke: solidStroke('#d4a574', 2) }),
  pathNode('bottom', 'M80 300 H440', { stroke: solidStroke('#d4a574', 2) }),
  pathNode('ring', ellipsePath({ x: 510, y: 150, width: 180, height: 180 }), {
    fill: { paint: solid('#a48bd433') }, stroke: solidStroke('#a48bd4', 2),
  }),
  pathNode('axis', 'M480 240 H720', { stroke: solidStroke('#a48bd4', 2) }),
]);

function SnipTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const snip = useSnipTool({ radiusPx: ctx.config.reach });
  return <TrialSceneCanvas features={FEATURES} tools={{ snip }} scene={scene} trial={ctx.trial} />;
}

export const SnipLabDemo = pathLab({
  title: 'Snip',
  config,
  tools: [{ id: 'snip', label: 'Snip', icon: icon('path-tools:snip') }],
  initial: 'snip',
  Trial: SnipTrial,
});
