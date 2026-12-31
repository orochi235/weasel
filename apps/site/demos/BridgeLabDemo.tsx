import { pathNode } from '@weasel-js/core';
import * as groups from '@weasel-js/editing/groups';
import { draw } from '@weasel-js/editing/presets';
import { f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solidStroke } from '@weasel-js/paint';
import { DEFAULT_BRIDGE_TENSION } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { useMemo } from 'react';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  tension: f.number(DEFAULT_BRIDGE_TENSION).range(0, 1.5).step(0.05).label('Tension'),
});

const FEATURES = [draw, pathTools.paths, pathTools.bridge];

const createLabScene = () => labScene([
  pathNode('arc', 'M60 300 C60 160 200 120 260 180', { stroke: solidStroke('#4a7fd4', 3) }),
  pathNode('hook', 'M420 120 L420 260 C420 330 520 330 540 260', { stroke: solidStroke('#7fb069', 3) }),
  pathNode('wire', 'M120 400 C200 360 260 440 340 400', { stroke: solidStroke('#a48bd4', 3) }),
], ['arc', 'hook']);

function BridgeTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, createLabScene);
  const { tension } = ctx.config;
  const tune = useMemo(() => ({ bridgePaths: { params: { tension } }, bridgeAnchors: { params: { tension } } }), [tension]);
  return (
    <>
      <TrialSceneCanvas features={FEATURES} scene={scene} trial={ctx.trial} selection={{ mode: 'multiple' }} tune={tune} />
      <LabPanel>
        <ActionBar group={groups.path} only={['bridgePaths', 'joinPaths']} />
        <ActionBar group={groups.anchors} only={['bridgeAnchors', 'joinAnchors']} />
      </LabPanel>
    </>
  );
}

export const BridgeLabDemo = pathLab({ title: 'Bridge', config, Trial: BridgeTrial });
