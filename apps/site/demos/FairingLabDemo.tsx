import { always, pathNode } from '@weasel-js/core';
import * as groups from '@weasel-js/editing/groups';
import { move, pick } from '@weasel-js/editing/presets';
import { TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solidStroke } from '@weasel-js/paint';
import { createCurvatureCombPreset } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import type { ActionTunings } from '@weasel-js/routing';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const FEATURES = [pick, move, pathTools.paths, pathTools.fairing, createCurvatureCombPreset(() => ({ scale: 4000 }))];
const CHROME = { 'path-edit.comb': always };
// The command has no key of its own; this canvas gives it one.
const TUNE: ActionTunings = { fairAnchors: { bindings: [{ kind: 'key', key: 'h' }] } };

/** Smooth at every anchor, but each one's two handles differ in length, so the comb steps there. */
const LOPSIDED =
  'M200 100 C260 100 420 110 460 200 C480 245 470 330 380 340 C299 349 160 360 140 260 C125 185 160 100 200 100 Z';

const createLabScene = () => labScene([pathNode('path', LOPSIDED, { stroke: solidStroke('#3b4252', 2) })], ['path']);

function FairingTrial({ ctx }: PathTrial) {
  const scene = useTrialScene(ctx, createLabScene);
  return (
    <>
      <TrialSceneCanvas
        features={FEATURES} scene={scene} trial={ctx.trial} defaultPathEdit={{ id: 'path' }} chromeVisibility={CHROME} tune={TUNE}
      />
      <LabPanel>
        <ActionBar group={groups.anchors} only={['fairAnchors']} />
      </LabPanel>
    </>
  );
}

export const FairingLabDemo = pathLab({ title: 'Fairing', Trial: FairingTrial });
