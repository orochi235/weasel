import { pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { ellipsePath, PathBuilder } from '@weasel-js/geom';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid } from '@weasel-js/paint';
import { usePlaneWarpTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { icon } from '../icons.gen';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';
import { expandWarpCommand, useHeldWarpSettings } from './warpLab';

const config = f.schema({
  mode: f.enum('perspective', [
    { value: 'free', label: 'Free' },
    { value: 'perspective', label: 'Perspective' },
  ]).radio().label('Mode'),
  tolerance: f.number(0.5).range(0.05, 5).step(0.05).suffix('px').label('Refit tolerance'),
});

const FEATURES = [draw, pathTools.paths, pathTools.warp];

/** The dark cells of a 6 × 4 board as one path, so their spacing shows how each mode fills the box. */
function checkerboard(x: number, y: number, cell: number) {
  const b = new PathBuilder();
  for (let i = 0; i < 24; i++) {
    const col = i % 6, row = Math.floor(i / 6);
    if ((row + col) % 2) continue;
    const left = x + col * cell, top = y + row * cell;
    b.moveTo(left, top).lineTo(left + cell, top).lineTo(left + cell, top + cell).lineTo(left, top + cell).close();
  }
  return b.build();
}

const createLabScene = () => labScene([
  pathNode('board', checkerboard(80, 80, 40), { fill: { paint: solid('#5b7fa8') } }),
  pathNode('disc', ellipsePath({ x: 340, y: 100, width: 120, height: 120 }), { fill: { paint: solid('#d4a574') } }),
], ['board', 'disc']);

function PlaneWarpTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const plane = usePlaneWarpTool(ctx.config);
  useHeldWarpSettings('plane');
  return <TrialSceneCanvas features={FEATURES} tools={{ plane }} scene={scene} trial={ctx.trial} selection={{ mode: 'multiple' }} />;
}

export const PlaneWarpLabDemo = pathLab({
  title: 'Plane warp',
  config,
  tools: [{ id: 'plane', label: 'Plane Warp', icon: icon('path-tools:planeWarp') }],
  initial: 'plane',
  chrome: [expandWarpCommand],
  Trial: PlaneWarpTrial,
});
