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
  spaceBy: f.enum('count', ['count', 'distance']).label('Space steps by'),
  steps: f.number(5).range(0, 24).step(1).label('Steps').showIf({ path: 'spaceBy', is: 'count' }),
  distance: f.number(40).range(4, 200).step(1).label('Distance').showIf({ path: 'spaceBy', is: 'distance' }),
  autoAlign: f.boolean(true).label('Match start points'),
  startOffset: f.number(0).range(-8, 8).step(1).label('Start offset'),
  rotate: f.boolean(true).label('Turn between rotations'),
});

const FEATURES = [draw, pathTools.paths, pathTools.pathEffects];

const STAR = 'M120 90 L138 136 L188 140 L150 172 L162 222 L120 194 L78 222 L90 172 L52 140 L102 136 Z';
const BOX = 'M440 110 L540 110 L540 250 L440 250 Z';

const createLabScene = (settings: ConfigOf<typeof config>) => labScene([
  pathNode('from', STAR, { fill: { paint: solid('#e4572e') }, stroke: solidStroke('#7a2412', 2) }),
  effectNode('tween', { kind: 'tween', ...settings }, ['from', 'to']),
  pathNode('to', BOX, { fill: { paint: solid('#2e86ab') }, stroke: solidStroke('#123f52', 6) }, { rotation: Math.PI / 4 }),
], ['tween'], withPathEffectsRegistry());

function TweenTrial({ ctx }: PathTrial<typeof config>) {
  const scene = useTrialScene(ctx, () => createLabScene(ctx.config));
  const tune = usePathEffectSettings(scene, 'tween', ctx.config);
  return (
    <>
      <TrialSceneCanvas features={FEATURES} scene={scene} trial={ctx.trial} selection={{ mode: 'multiple' }} tune={tune} />
      <LabPanel>
        <ActionBar group={pathToolsGroups.pathEffects} only={['tween', 'expandPathEffect']} />
      </LabPanel>
    </>
  );
}

export const TweenLabDemo = pathLab({ title: 'Tween', config, Trial: TweenTrial });
