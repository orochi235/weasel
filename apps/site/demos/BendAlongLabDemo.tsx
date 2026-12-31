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
  fit: f.enum('stretch', ['stretch', 'natural']).label('Fit'),
  baseline: f.number(0.5).range(0, 1).step(0.05).label('Spine runs through'),
  flip: f.boolean(false).label('Flip across the spine'),
  tolerance: f.number(0.5).range(0.1, 4).step(0.1).suffix('px').label('Refit tolerance'),
});

const FEATURES = [draw, pathTools.paths, pathTools.pathEffects];

export const createLabScene = (settings: ConfigOf<typeof config>) => labScene([
  pathNode('ribbon', 'M60 40 L220 40 L250 70 L220 100 L60 100 L90 70 Z', {
    fill: { paint: solid('#7fb069') }, stroke: solidStroke('#3d5a2a', 2),
  }),
  pathNode('spine', 'M80 300 C180 160 300 420 420 260 C500 160 580 200 640 280', { stroke: solidStroke('#8a8a8a') }),
  effectNode('bent', { kind: 'bendAlong', ...settings }, ['ribbon', 'spine']),
], ['spine'], withPathEffectsRegistry());

function BendTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, () => createLabScene(ctx.config));
  const tune = usePathEffectSettings(scene, 'bendAlong', ctx.config);
  return (
    <>
      <TrialSceneCanvas
        features={FEATURES} scene={scene} trial={ctx.trial} defaultPathEdit={{ id: 'spine' }} selection={{ mode: 'multiple' }} tune={tune}
      />
      <LabPanel>
        <ActionBar group={pathToolsGroups.pathEffects} only={['bendAlong', 'expandPathEffect']} />
      </LabPanel>
    </>
  );
}

export const BendAlongLabDemo = pathLab({ title: 'Bend along a path', config, Trial: BendTrial });
