import { always, pathNode } from '@weasel-js/core';
import * as groups from '@weasel-js/editing/groups';
import { move, pick } from '@weasel-js/editing/presets';
import { TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid, solidStroke } from '@weasel-js/paint';
import * as pathToolsGroups from '@weasel-js/path-tools/groups';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const FEATURES = [pick, move, pathTools.paths, pathTools.pathStructure];
/** The arrows and the start ring, off by default. */
const CHROME = { 'path-edit.direction': always };
/** The ring's third anchor, ready to be made the start. */
const OPENING = { id: 'ring', anchors: [2] };

const RING = 'M200 60 C240 60 273 84 286 122 C298 160 285 199 253 223 C221 246 179 246 147 223 C115 199 102 160 114 122 C127 84 160 60 200 60 Z';
/** One color per anchor. The closing curve's end sits on the start and takes its color again. */
const RING_COLORS = [
  1.0, 0.35, 0.35, 1,
  1.0, 0.8, 0.3, 1,
  0.4, 0.85, 0.45, 1,
  0.35, 0.6, 1.0, 1,
  0.75, 0.45, 1.0, 1,
  1.0, 0.35, 0.35, 1,
];
const WAVE = 'M360 220 C390 140 420 140 450 200 C470 240 500 240 520 180';

const createLabScene = () => labScene([
  pathNode('ring', RING, { fill: { paint: solid('#ffffff') }, vertexColors: RING_COLORS }),
  pathNode('wave', WAVE, { stroke: solidStroke('#3a3a3a', 3) }),
], ['ring']);

function DirectionTrial({ ctx }: PathTrial) {
  const scene = useTrialScene(ctx, createLabScene);
  return (
    <>
      <TrialSceneCanvas features={FEATURES} scene={scene} trial={ctx.trial} defaultPathEdit={OPENING} chromeVisibility={CHROME} />
      <LabPanel>
        <ActionBar group={groups.anchors} only={['setPathStart']} />
        <ActionBar group={groups.path} only={['reversePath']} />
        <ActionBar group={pathToolsGroups.pathOverlays} />
      </LabPanel>
    </>
  );
}

export const PathDirectionLabDemo = pathLab({ title: 'Path start and direction', Trial: DirectionTrial });
