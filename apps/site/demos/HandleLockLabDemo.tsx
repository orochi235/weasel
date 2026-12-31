import { pathNode } from '@weasel-js/core';
import * as groups from '@weasel-js/editing/groups';
import { move, pick } from '@weasel-js/editing/presets';
import { TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solidStroke } from '@weasel-js/paint';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const FEATURES = [pick, move, pathTools.paths, pathTools.handleLocks];

const BLOB = 'M240 80 C320 80 380 140 380 200 C380 260 330 300 240 320 C200 300 100 260 100 200 C100 140 160 80 240 80 Z';

const createLabScene = () => labScene([pathNode('path', BLOB, { stroke: solidStroke('#a48bd4', 2) })], ['path']);

function HandleLockTrial({ ctx }: PathTrial) {
  const scene = useTrialScene(ctx, createLabScene);
  return (
    <>
      <TrialSceneCanvas features={FEATURES} scene={scene} trial={ctx.trial} defaultPathEdit={{ id: 'path' }} />
      <LabPanel>
        <ActionBar group={groups.anchors} only={['handleLock.angle', 'handleLock.length']} />
      </LabPanel>
    </>
  );
}

export const HandleLockLabDemo = pathLab({ title: 'Handle locks', Trial: HandleLockTrial });
