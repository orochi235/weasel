import { pathNode } from '@weasel-js/core';
import * as groups from '@weasel-js/editing/groups';
import { draw } from '@weasel-js/editing/presets';
import { TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid, solidStroke } from '@weasel-js/paint';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { LastOperationPanel } from '@weasel-js/ui-canvas/components/LastOperationPanel';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const FEATURES = [draw, pathTools.paths, pathTools.addExtremes];
/** The two ends of the segment that closes the blob. */
const OPENING = { id: 'path', anchors: [0, 2] };

/** A blob of three curves, none of whose anchors sits at an extreme. */
const BLOB = 'M180 240 C190 170 250 100 320 80 C460 40 560 220 460 340 C380 436 160 380 180 240 Z';

const createLabScene = () =>
  labScene([pathNode('path', BLOB, { fill: { paint: solid('#bfe3c0') }, stroke: solidStroke('#3b4252', 2) })], ['path']);

function AddExtremesTrial({ ctx }: PathTrial) {
  const scene = useTrialScene(ctx, createLabScene);
  return (
    <>
      <TrialSceneCanvas features={FEATURES} scene={scene} trial={ctx.trial} defaultPathEdit={OPENING} />
      <LabPanel>
        <ActionBar group={groups.anchors} only={['addExtremeAnchors']} />
        <LastOperationPanel />
      </LabPanel>
    </>
  );
}

export const AddExtremesLabDemo = pathLab({ title: 'Add extremes', Trial: AddExtremesTrial });
