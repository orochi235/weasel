import { PATH_GESTURE_TAGS, pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solidStroke } from '@weasel-js/paint';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { LastOperationPanel } from '@weasel-js/ui-canvas/components/LastOperationPanel';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const FEATURES = [draw, pathTools.paths, pathTools.resample];

/** An open wave with anchors bunched unevenly along it, cornered twice in the middle. */
const WAVE = 'M80 300 C120 120 160 120 200 220 C220 270 300 300 320 180 L380 120 C420 60 470 80 520 180 C540 220 600 260 660 200';

const createLabScene = () => labScene([pathNode('path', WAVE, { stroke: solidStroke('#3b4252', 2) })], ['path']);

function ResampleTrial({ ctx }: PathTrial) {
  const scene = useTrialScene(ctx, createLabScene);
  return (
    <>
      <TrialSceneCanvas features={FEATURES} scene={scene} trial={ctx.trial} defaultPathEdit={{ id: 'path' }} />
      <LabPanel>
        <ActionBar tag={PATH_GESTURE_TAGS.command} only={['resamplePath']} />
        <LastOperationPanel />
      </LabPanel>
    </>
  );
}

export const ResampleLabDemo = pathLab({ title: 'Resample a path', Trial: ResampleTrial });
