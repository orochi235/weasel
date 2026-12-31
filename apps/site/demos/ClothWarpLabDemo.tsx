import { pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { PathBuilder, starPath } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid } from '@weasel-js/paint';
import { useClothWarpTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { icon } from '../icons.gen';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';
import { expandWarpCommand, useHeldWarpSettings } from './warpLab';

const config = f.schema({
  rows: f.number(3).range(1, 8).step(1).label('Rows'),
  cols: f.number(3).range(1, 8).step(1).label('Columns'),
  mapping: f.enum('bicubic', [
    { value: 'bicubic', label: 'Bicubic' },
    { value: 'coons', label: 'Coons' },
  ]).radio().label('Mapping'),
  tolerance: f.number(0.5).range(0.05, 5).step(0.05).suffix('px').label('Refit tolerance'),
});

const FEATURES = [draw, pathTools.paths, pathTools.warp];

/** Horizontal bars as one path: straight lines that show every bend. */
function stripes(x: number, y: number, width: number) {
  const b = new PathBuilder();
  for (let top = y; top < y + 180; top += 40) {
    b.moveTo(x, top).lineTo(x + width, top).lineTo(x + width, top + 20).lineTo(x, top + 20).close();
  }
  return b.build();
}

const createLabScene = () => labScene([
  pathNode('banner', stripes(100, 100, 300), { fill: { paint: solid('#5b7fa8') } }),
  pathNode('star', starPath({ x: 520, y: 190 }, 70, 5, 30, -Math.PI / 2), { fill: { paint: solid('#d4a574') } }),
], ['banner']);

function ClothWarpTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const cloth = useClothWarpTool(ctx.config);
  useHeldWarpSettings('cloth');
  return <TrialSceneCanvas features={FEATURES} tools={{ cloth }} scene={scene} trial={ctx.trial} selection={{ mode: 'multiple' }} />;
}

export const ClothWarpLabDemo = pathLab({
  title: 'Cloth warp',
  config,
  tools: [{ id: 'cloth', label: 'Cloth Warp', icon: icon('path-tools:clothWarp') }],
  initial: 'cloth',
  chrome: [expandWarpCommand],
  Trial: ClothWarpTrial,
});
