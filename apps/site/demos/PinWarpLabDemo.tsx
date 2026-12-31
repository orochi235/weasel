import { pathNode, type RectPose } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid } from '@weasel-js/paint';
import { usePinWarpTool, withPathWarp } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { icon } from '../icons.gen';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';
import { expandWarpCommand, useHeldWarpSettings } from './warpLab';

const config = f.schema({
  tolerance: f.number(0.5).range(0.05, 5).step(0.05).suffix('px').label('Refit tolerance'),
});

const FEATURES = [draw, pathTools.paths, pathTools.warp];

/** A long bar with a head at one end, so a bend reads along its length. */
const EEL = 'M80 170 L420 170 C470 150 520 170 520 195 C520 220 470 240 420 220 L80 220 Z';
/** Pins along the eel, none moved yet: the lab opens ready to drag. */
const PINS = [{ x: 110, y: 195 }, { x: 290, y: 195 }, { x: 480, y: 195 }].map((p) => ({ from: p, to: p }));

const createLabScene = () => {
  const eel = pathNode('eel', EEL, { fill: { paint: solid('#7fb069') } });
  const pinned = withPathWarp(eel, { kind: 'pin', pins: PINS }) as { pose: RectPose; data: unknown };
  return labScene([{ ...eel, ...pinned }], ['eel']);
};

function PinWarpTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const pin = usePinWarpTool(ctx.config);
  useHeldWarpSettings('pin');
  return <TrialSceneCanvas features={FEATURES} tools={{ pin }} scene={scene} trial={ctx.trial} />;
}

export const PinWarpLabDemo = pathLab({
  title: 'Pin warp',
  config,
  tools: [{ id: 'pin', label: 'Pin Warp', icon: icon('path-tools:pinWarp') }],
  initial: 'pin',
  chrome: [expandWarpCommand],
  Trial: PinWarpTrial,
});
