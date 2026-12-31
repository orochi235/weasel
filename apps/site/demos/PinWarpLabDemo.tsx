import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { PathBuilder } from '@weasel-js/geom';
import { usePinWarpTool, withPathWarp } from '@weasel-js/path-tools';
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
import { useMemo } from 'react';
import { expandWarpCommand, pathLeaf, useHeldWarpSettings } from './warpLab';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { icon } from '../icons.gen';
import { useSelection } from '@weasel-js/editing';
import { draw } from '@weasel-js/editing/presets';

const FEATURES = [draw, pathTools.paths, pathTools.warp] as const;

const config = f.schema({
  tolerance: f.number(0.5).range(0.05, 5).step(0.05).suffix('px').label('Refit tolerance'),
});
type Config = ConfigOf<typeof config>;
type State = SceneTrialState<unknown, 'default', RectPose>;

/** A long bar with a head at one end, so a bend reads along its length. */
function eel() {
  return new PathBuilder()
    .moveTo(80, 170).lineTo(420, 170).curveTo(470, 150, 520, 170, 520, 195)
    .curveTo(520, 220, 470, 240, 420, 220).lineTo(80, 220).close()
    .build();
}

/** Three pins along the eel, none moved yet: the lab opens ready to drag. */
const PINS = [{ x: 110, y: 195 }, { x: 290, y: 195 }, { x: 480, y: 195 }].map((p) => ({ from: p, to: p }));

const createLabScene = () => {
  const bare = pathLeaf('eel', eel(), '#7fb069');
  const pinned = withPathWarp(bare, { kind: 'pin', pins: PINS });
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    initial: [{ ...bare, ...(pinned as { pose: RectPose; data: unknown }) }],
  });
  scene.setSelection(SELECTED);
  return scene;
};

const SELECTED = [asNodeId('eel')];

function PinWarpTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const scene = useTrialScene(ctx, createLabScene);
  const selection = useSelection({ scene, mode: 'multiple' });
  const { tolerance } = ctx.config;
  const settings = useMemo(() => ({ tolerance }), [tolerance]);
  useHeldWarpSettings('pin');
  const pin = usePinWarpTool(settings);
  return (
    <TrialSceneCanvas
      features={FEATURES}
      scene={scene}
      selection={selection}
      trial={ctx.trial}
      tools={{ pin }}
    />
  );
}

const pinWarpInstrument = defineInstrument<State, Config>({
  name: 'Pin Warp',
  config,
  initialState: () => ({ scene: null }),
  tools: {
    tools: [
      { id: 'select', label: 'Select', icon: icon('editing:select') },
      { id: 'pin', label: 'Pin Warp', icon: icon('path-tools:pinWarp') },
    ],
    initial: 'pin',
  },
  chrome: [expandWarpCommand],
  render: (ctx) => <PinWarpTrial ctx={ctx} />,
});

export function PinWarpLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Pin warp" instruments={[pinWarpInstrument]} />
    </div>
  );
}
