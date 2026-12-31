import { always, pathNode, type SceneCanvasApi } from '@weasel-js/core';
import { move, pick } from '@weasel-js/editing/presets';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solidStroke } from '@weasel-js/paint';
import { createCurvatureCombPreset } from '@weasel-js/path-tools';
import * as pathToolsGroups from '@weasel-js/path-tools/groups';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { useEffect, useMemo, useRef } from 'react';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  scale: f.number(3000).range(200, 12000).step(100).label('Comb scale'),
  teeth: f.number(24).range(4, 64).step(1).label('Teeth per segment'),
});

const CHROME = { 'path-edit.comb': always };

/** Smooth at both inner anchors, but each one's handles are lopsided, so the comb jumps there. */
const S_CURVE = 'M80 300 C80 180 160 120 260 120 C300 120 440 140 460 260 C470 320 560 360 620 300';

const createLabScene = () => labScene([pathNode('path', S_CURVE, { stroke: solidStroke('#3b4252', 2) })], ['path']);

function CombTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const { scale, teeth } = ctx.config;

  // The preset reads its options every frame, so a slider repaints the comb rather than rebuilding the features.
  const options = useRef({ scale, samplesPerSegment: teeth });
  const features = useMemo(() => [pick, move, pathTools.paths, createCurvatureCombPreset(() => options.current)], []);
  const canvas = useRef<SceneCanvasApi>(null);
  useEffect(() => {
    options.current = { scale, samplesPerSegment: teeth };
    canvas.current?.requestRedraw();
  }, [scale, teeth]);

  return (
    <>
      <TrialSceneCanvas
        ref={canvas} features={features} scene={scene} trial={ctx.trial} defaultPathEdit={{ id: 'path' }} chromeVisibility={CHROME}
      />
      <LabPanel>
        <ActionBar group={pathToolsGroups.pathOverlays} />
      </LabPanel>
    </>
  );
}

export const CurvatureCombLabDemo = pathLab({ title: 'Curvature comb', config, Trial: CombTrial });
