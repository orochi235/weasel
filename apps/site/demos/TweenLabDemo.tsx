import { solid, solidStroke } from '@weasel-js/paint';
import { asNodeId, createScene, PATH_EFFECT_DERIVATIONS, pathEffectNode, pathNode, type RectPose, withPathEffectsRegistry } from '@weasel-js/core';
import { usePenTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import {
  type ConfigOf,
  defineInstrument,
  f,
  Lab,
  type RenderContext,
  type SceneTrialState,
  TrialSceneCanvas,
  useTrialScene,
} from '@weasel-js/labkit';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { PathEffectFrame, usePathEffectProbe, usePathEffectSettings } from './pathEffectLab';
import { icon } from '../icons.gen';
import { useSelection } from '@weasel-js/editing';
import { draw } from '@weasel-js/editing/presets';

const FEATURES = [draw, pathTools.paths, pathTools.pathEffects] as const;

const config = f.schema({
  spaceBy: f.enum('count', ['count', 'distance']).label('Space steps by'),
  steps: f.number(5).range(0, 24).step(1).label('Steps').showIf({ path: 'spaceBy', is: 'count' }),
  distance: f.number(40).range(4, 200).step(1).label('Distance').showIf({ path: 'spaceBy', is: 'distance' }),
  autoAlign: f.boolean(true).label('Match start points'),
  startOffset: f.number(0).range(-8, 8).step(1).label('Start offset'),
  direction: f.enum('auto', ['auto', 'forward', 'backward']).label('Second shape runs'),
  rotate: f.boolean(true).label('Turn between rotations'),
  orient: f.boolean(false).label('Turn to spine'),
});
type Config = ConfigOf<typeof config>;
type State = SceneTrialState<unknown, 'default', RectPose>;

/** The control panel as `tween` and `editPathEffect` params. */
const settingsOf = (c: Config) => ({
  spaceBy: c.spaceBy,
  steps: c.steps,
  distance: c.distance,
  autoAlign: c.autoAlign,
  startOffset: c.startOffset,
  reverse: c.direction === 'auto' ? ('auto' as const) : c.direction === 'backward',
  rotate: c.rotate,
  orient: c.orient,
});

const BLEND = asNodeId('tween');

function createLabScene(cfg: Config) {
  const from = pathNode('from', 'M120 90 L138 136 L188 140 L150 172 L162 222 L120 194 L78 222 L90 172 L52 140 L102 136 Z', {
    fill: { paint: solid('#e4572e') },
    stroke: solidStroke('#7a2412', 2),
  });
  const to = pathNode('to', 'M440 110 L540 110 L540 250 L440 250 Z', {
    fill: { paint: solid('#2e86ab') },
    stroke: solidStroke('#123f52', 6),
  }, { rotation: Math.PI / 4 });
  // An `'auto'` direction is the effect's own default: no `reverse`, so `autoAlign` decides.
  const { reverse, ...settings } = settingsOf(cfg);
  const tween = {
    ...pathEffectNode(
      { kind: 'tween', ...settings, ...(reverse === 'auto' ? {} : { reverse }) },
      [from.id, to.id], 'default', PATH_EFFECT_DERIVATIONS,
    ),
    id: BLEND,
  };
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    registry: withPathEffectsRegistry(),
    initial: [from, tween, to],
  });
  scene.setSelection([BLEND]);
  return scene;
}

function TweenTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const pen = usePenTool();
  const scene = useTrialScene(ctx, () => createLabScene(ctx.config));
  const selection = useSelection({ scene });
  // A tween made from the bar or with Alt+Shift+B takes the panel's settings.
  const tune = usePathEffectSettings(scene, 'tween', ctx.config, settingsOf);
  usePathEffectProbe(scene);

  return (
    <PathEffectFrame>
      <TrialSceneCanvas
        features={FEATURES}
        defaultTools={['rect']}
        tools={{ pen }}
        scene={scene}
        selection={selection}
        trial={ctx.trial}
        tune={tune}
      />
    </PathEffectFrame>
  );
}

const tweenInstrument = defineInstrument<State, Config>({
  name: 'Tween',
  config,
  initialState: () => ({ scene: null }),
  tools: {
    tools: [
      { id: 'select', label: 'Select', icon: icon('editing:select') },
      { id: 'rect', label: 'Rectangle', icon: icon('editing:rect') },
      { id: 'pen', label: 'Pen', icon: icon('core:pen') },
    ],
  },
  render: (ctx) => <TweenTrial ctx={ctx} />,
});

export function TweenLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Tween" instruments={[tweenInstrument]} />
    </div>
  );
}
