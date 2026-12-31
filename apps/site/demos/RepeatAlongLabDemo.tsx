import { pathNode, withPathEffectsRegistry } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { type ConfigOf, f, TrialSceneCanvas, useTrialScene } from '@weasel-js/labkit';
import { solid, solidStroke } from '@weasel-js/paint';
import * as pathToolsGroups from '@weasel-js/path-tools/groups';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { effectNode, usePathEffectSettings } from './pathEffectLab';
import { LabPanel, labScene, pathLab, type PathTrial } from './pathLab/pathLab';

const config = f.schema({
  count: f.number(9).range(1, 40).step(1).label('Copies'),
  spacing: f.number(0).range(0, 120).step(5).suffix('px').label('Spacing (0 spreads them end to end)'),
  align: f.enum('start', ['start', 'center', 'end']).label('Spaced run sits at'),
  offset: f.number(0).range(-100, 100).step(5).suffix('px').label('Slide along'),
  orient: f.boolean(true).label('Turn to the path'),
});

const FEATURES = [draw, pathTools.paths, pathTools.pathEffects];

const createLabScene = (settings: ConfigOf<typeof config>) => labScene([
  pathNode('tile', 'M40 40 L76 56 L40 72 L50 56 Z', { fill: { paint: solid('#d1495b') }, stroke: solidStroke('#6b1f2a', 1.5) }),
  pathNode('track', 'M80 320 C200 180 320 460 440 300 C520 200 600 240 660 320', { stroke: solidStroke('#8a8a8a') }),
  effectNode('copies', { kind: 'repeatAlong', ...settings }, ['tile', 'track']),
], ['track'], withPathEffectsRegistry());

function RepeatTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, () => createLabScene(ctx.config));
  const tune = usePathEffectSettings(scene, 'repeatAlong', ctx.config);
  return (
    <>
      <TrialSceneCanvas
        features={FEATURES} scene={scene} trial={ctx.trial} defaultPathEdit={{ id: 'track' }} selection={{ mode: 'multiple' }} tune={tune}
      />
      <LabPanel>
        <ActionBar group={pathToolsGroups.pathEffects} only={['repeatAlong', 'expandPathEffect']} />
      </LabPanel>
    </>
  );
}

export const RepeatAlongLabDemo = pathLab({ title: 'Repeat along a path', config, Trial: RepeatTrial });
