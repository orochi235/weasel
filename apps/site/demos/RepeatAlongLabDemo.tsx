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
  count: f.number(9).range(1, 40).step(1).label('Copies'),
  spacing: f.number(0).range(0, 120).step(5).suffix('px').label('Spacing (0 spreads them end to end)'),
  align: f.enum('start', ['start', 'center', 'end']).label('Spaced run sits at'),
  offset: f.number(0).range(-100, 100).step(5).suffix('px').label('Slide along'),
  orient: f.boolean(true).label('Turn to the path'),
});
type Config = ConfigOf<typeof config>;
type State = SceneTrialState<unknown, 'default', RectPose>;

const settingsOf = (c: Config) => ({
  count: c.count, spacing: c.spacing, align: c.align, offset: c.offset, orient: c.orient,
});

const TRACK = asNodeId('track');
/** The track opens in path edit, its anchors up for dragging. */
const OPENING = { id: TRACK };

/** The scene a trial opens on, its copies set as the trial's config is: a seeded trial and a Reset match the panel. */
function createLabScene(cfg: Config) {
  const tile = pathNode('tile', 'M40 40 L76 56 L40 72 L50 56 Z', {
    fill: { paint: solid('#d1495b') },
    stroke: solidStroke('#6b1f2a', 1.5),
  });
  const track = pathNode('track', 'M80 320 C200 180 320 460 440 300 C520 200 600 240 660 320', {
    fill: null,
    stroke: solidStroke('#8a8a8a', 1),
  });
  const copies = { ...pathEffectNode({ kind: 'repeatAlong', ...settingsOf(cfg) }, [tile.id, track.id], 'default', PATH_EFFECT_DERIVATIONS), id: asNodeId('copies') };
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    registry: withPathEffectsRegistry(),
    initial: [tile, track, copies],
  });
  // Selected here, not seeded by the hook, so a Reset selects the track that path edit reopens.
  scene.setSelection([TRACK]);
  return scene;
}

function RepeatTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const pen = usePenTool();
  const scene = useTrialScene(ctx, () => createLabScene(ctx.config));
  const selection = useSelection({ scene });
  // A repeat made from the bar or with Alt+Shift+R takes the panel's settings.
  const tune = usePathEffectSettings(scene, 'repeatAlong', ctx.config, settingsOf);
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
        defaultPathEdit={OPENING}
        tune={tune}
      />
    </PathEffectFrame>
  );
}

const repeatInstrument = defineInstrument<State, Config>({
  name: 'Repeat along a path',
  config,
  initialState: () => ({ scene: null }),
  tools: {
    tools: [
      { id: 'select', label: 'Select', icon: icon('editing:select') },
      { id: 'rect', label: 'Rectangle', icon: icon('editing:rect') },
      { id: 'pen', label: 'Pen', icon: icon('core:pen') },
    ],
  },
  render: (ctx) => <RepeatTrial ctx={ctx} />,
});

export function RepeatAlongLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Repeat along a path" instruments={[repeatInstrument]} />
    </div>
  );
}
