import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { PathBuilder, starPath, type PolygonPath } from '@weasel-js/geom';
import { useClothWarpTool } from '@weasel-js/path-tools';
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
  rows: f.number(3).range(1, 8).step(1).label('Rows'),
  cols: f.number(3).range(1, 8).step(1).label('Columns'),
  mapping: f.enum('bicubic', [
    { value: 'bicubic', label: 'Bicubic' },
    { value: 'coons', label: 'Coons' },
  ]).radio().label('Mapping'),
  tolerance: f.number(0.5).range(0.05, 5).step(0.05).suffix('px').label('Refit tolerance'),
});
type Config = ConfigOf<typeof config>;
type State = SceneTrialState<unknown, 'default', RectPose>;

/** Five horizontal bars as one path: straight lines that show every bend. */
function stripes(x: number, y: number, width: number, height: number): PolygonPath {
  const b = new PathBuilder();
  const band = height / 9;
  for (let i = 0; i < 5; i++) {
    const top = y + 2 * i * band;
    b.moveTo(x, top).lineTo(x + width, top).lineTo(x + width, top + band).lineTo(x, top + band).close();
  }
  return b.build();
}

const createLabScene = () => {
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    initial: [
      pathLeaf('banner', stripes(100, 100, 300, 180), '#5b7fa8'),
      pathLeaf('star', starPath({ x: 520, y: 190 }, 70, 5, 30, -Math.PI / 2), '#d4a574'),
    ],
  });
  scene.setSelection(SELECTED);
  return scene;
};

const SELECTED = [asNodeId('banner')];

function ClothWarpTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const scene = useTrialScene(ctx, createLabScene);
  const selection = useSelection({ scene, mode: 'multiple' });
  const { rows, cols, mapping, tolerance } = ctx.config;
  const settings = useMemo(() => ({ rows, cols, mapping, tolerance }), [rows, cols, mapping, tolerance]);
  useHeldWarpSettings('cloth');
  const cloth = useClothWarpTool(settings);
  return (
    <TrialSceneCanvas
      features={FEATURES}
      scene={scene}
      selection={selection}
      trial={ctx.trial}
      tools={{ cloth }}
    />
  );
}

const clothWarpInstrument = defineInstrument<State, Config>({
  name: 'Cloth Warp',
  config,
  initialState: () => ({ scene: null }),
  tools: {
    tools: [
      { id: 'select', label: 'Select', icon: icon('editing:select') },
      { id: 'cloth', label: 'Cloth Warp', icon: icon('path-tools:clothWarp') },
    ],
    initial: 'cloth',
  },
  chrome: [expandWarpCommand],
  render: (ctx) => <ClothWarpTrial ctx={ctx} />,
});

export function ClothWarpLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Cloth warp" instruments={[clothWarpInstrument]} />
    </div>
  );
}
