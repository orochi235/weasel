import { always, pathNode } from '@weasel-js/core';
import { move, pick } from '@weasel-js/editing/presets';
import { TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solidStroke } from '@weasel-js/paint';
import { createCurvatureCombPreset } from '@weasel-js/path-tools';
import * as pathToolsGroups from '@weasel-js/path-tools/groups';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const FEATURES = [pick, move, pathTools.paths, pathTools.poise, createCurvatureCombPreset(() => ({ scale: 3000 }))];
/** Poise lines are off by default; the comb stays off until its button shows it. */
const CHROME = { 'path-edit.poise': always };

/** Two curved segments, the first with one handle much longer than the other. */
const ARCS = 'M100 320 C140 200 260 140 340 140 C420 140 520 180 560 320';

const createLabScene = () => labScene([pathNode('path', ARCS, { stroke: solidStroke('#3b4252', 2) })], ['path']);

function PoiseTrial({ ctx }: PathTrial) {
  const scene = useTrialScene(ctx, createLabScene);
  return (
    <>
      <TrialSceneCanvas
        features={FEATURES} scene={scene} trial={ctx.trial} defaultPathEdit={{ id: 'path' }} chromeVisibility={CHROME}
      />
      <LabPanel>
        <ActionBar group={pathToolsGroups.pathOverlays} />
      </LabPanel>
    </>
  );
}

export const PoiseLabDemo = pathLab({ title: 'Poise', Trial: PoiseTrial });
