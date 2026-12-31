import { pathNode } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solidStroke } from '@weasel-js/paint';
import { usePathEditMode, useTugTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { useLatest } from '@weasel-js/react';
import { useMemo } from 'react';
import { icon } from '../icons.gen';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  mode: f.enum('tangent', [
    { value: 'tangent', label: 'Tangent' },
    { value: 'curvature', label: 'Curvature' },
    { value: 'eased', label: 'Eased' },
  ]).radio().label('Tug along'),
});

const FEATURES = [draw, pathTools.paths, pathTools.tug];

/** The path the lab opens in path edit: a gentle curve, between a straight path and a tight curl. */
export const SEEDED_PATH_ID = 'gentle';

const createLabScene = () => labScene([
  pathNode('straight', 'M60 70 L280 70', { stroke: solidStroke('#7fb069', 3) }),
  pathNode(SEEDED_PATH_ID, 'M60 170 C160 170 240 165 320 120', { stroke: solidStroke('#e0a458', 3) }),
  pathNode('tight', 'M60 300 C130 300 180 290 190 250', { stroke: solidStroke('#a48bd4', 3) }),
], [SEEDED_PATH_ID]);

function TugTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  // Path edit as a mode, which is what makes Tug usable there and Escape return to Anchors. Unjournaled, so each drag is an undo step.
  const { modes, pathEdit } = usePathEditMode(scene, { id: SEEDED_PATH_ID, journalSoftModes: () => false });
  const tug = useTugTool();
  // Read on every call, so a change in the panel reaches a drag already under way.
  const live = useLatest(ctx.config);
  const tune = useMemo(() => ({ tugPath: { params: () => live.current } }), [live]);
  return (
    <TrialSceneCanvas
      features={FEATURES} tools={{ tug }} scene={scene} trial={ctx.trial}
      modes={modes} pathEdit={pathEdit} defaultPathEdit={{ id: SEEDED_PATH_ID }} tune={tune}
    />
  );
}

export const TugLabDemo = pathLab({
  title: 'Tug',
  config,
  tools: [
    { id: 'anchors', label: 'Anchors', icon: icon('core:anchors') },
    { id: 'tug', label: 'Tug', icon: icon('path-tools:tug') },
  ],
  initial: 'tug',
  Trial: TugTrial,
});
