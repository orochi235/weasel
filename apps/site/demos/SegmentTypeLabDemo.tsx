import { pathNode } from '@weasel-js/core';
import * as groups from '@weasel-js/editing/groups';
import { move, pick } from '@weasel-js/editing/presets';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid, solidStroke } from '@weasel-js/paint';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { useMemo } from 'react';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  shiftC: f.enum<'flip' | 'line' | 'curve'>('flip', [
    { value: 'flip', label: 'Flip' },
    { value: 'line', label: 'Straighten' },
    { value: 'curve', label: 'Curve' },
  ]).toggle().label('Shift+C'),
});

const FEATURES = [pick, move, pathTools.paths, pathTools.segmentType];
/** The top edge's two anchors, so Shift+C has a segment to convert. */
const OPENING = { id: 'tab', anchors: [1, 2] };

/** Two straight sides, a curved shoulder, and a straight closing base. */
const TAB = 'M80 240 L80 100 L220 100 C290 100 330 160 330 240 Z';

const createLabScene = () =>
  labScene([pathNode('tab', TAB, { fill: { paint: solid('#9cc5e8') }, stroke: solidStroke('#2d5f8a', 2) })], ['tab']);

function SegmentTypeTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const { shiftC } = ctx.config;
  const tune = useMemo(() => ({ convertSegments: { params: shiftC === 'flip' ? {} : { to: shiftC } } }), [shiftC]);
  return (
    <>
      <TrialSceneCanvas features={FEATURES} scene={scene} trial={ctx.trial} defaultPathEdit={OPENING} tune={tune} />
      <LabPanel>
        <ActionBar group={groups.anchors} only={['convertSegments']} />
      </LabPanel>
    </>
  );
}

export const SegmentTypeLabDemo = pathLab({ title: 'Segment type', config, Trial: SegmentTypeTrial });
