import { solid } from '@weasel-js/paint';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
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
import { useCallback, useMemo, useState } from 'react';
import { createMeshLayers, type MeshShow } from './pinWarpSolverLab/meshLayer';
import type { StepPick } from './pinWarpSolverLab/meshModel';
import { createReadout, SolverPanel } from './pinWarpSolverLab/SolverPanel';
import { PRESETS, type PresetId } from './pinWarpSolverLab/presets';
import s from './pinWarpSolverLab/PinWarpSolverLab.module.css';
import { pathLeaf } from './warpLab';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { icon } from '../icons.gen';
import { useSelection } from '@weasel-js/editing';
import { draw } from '@weasel-js/editing/presets';

const FEATURES = [draw, pathTools.paths, pathTools.warp] as const;

const config = f.schema({
  preset: f.enum<PresetId>('disc', (Object.keys(PRESETS) as PresetId[]).map((value) => ({ value, label: PRESETS[value].label })))
    .radio().label('Pins'),
  mesh: f.enum<MeshShow>('area', [
    { value: 'area', label: 'Area' },
    { value: 'wire', label: 'Wire' },
    { value: 'off', label: 'Off' },
  ]).radio().label('Mesh').describe('Area colors each triangle by its area now over its area at rest; Wire leaves only the turned-over ones filled.'),
});
type Config = ConfigOf<typeof config>;
type State = SceneTrialState<unknown, 'default', RectPose>;

export const SHAPE_ID = 'shape';
const SELECTED = [asNodeId(SHAPE_ID)];

/** The preset's shape holding its pins, already dragged, so the lab opens on the warp. */
export function createLabScene(preset: PresetId) {
  const { shape, pins } = PRESETS[preset];
  const bare = pathLeaf(SHAPE_ID, shape, '#ffffff1f', { stroke: { paint: solid('#14141a'), width: 2 } });
  const pinned = withPathWarp(bare, { kind: 'pin', pins });
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    initial: [{ ...bare, ...(pinned as { pose: RectPose; data: unknown }) }],
  });
  scene.setSelection(SELECTED);
  return scene;
}

function SolverTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const { preset, mesh } = ctx.config;
  const [step, setStep] = useState<StepPick>(null);
  const create = useCallback(() => createLabScene(preset), [preset]);
  const scene = useTrialScene(ctx, create);
  const selection = useSelection({ scene, mode: 'multiple' });
  const pin = usePinWarpTool();
  const [readout] = useState(createReadout);
  const layers = useMemo(() => {
    const built = createMeshLayers({ scene, nodeId: asNodeId(SHAPE_ID), display: () => ({ step, show: mesh }), onModel: readout.set });
    return { mesh: { layer: built.mesh, before: 'scene' }, backward: { layer: built.backward, after: 'scene' } };
  }, [scene, step, mesh, readout]);
  return (
    <div className={s.trial}>
      <div className={s.layout}>
        <TrialSceneCanvas
          features={FEATURES}
          scene={scene}
          selection={selection}
          trial={ctx.trial}
          tools={{ pin }}
          layers={layers}
        />
        <SolverPanel readout={readout} caption={PRESETS[preset].caption} onPick={setStep} />
      </div>
    </div>
  );
}

const solverInstrument = defineInstrument<State, Config>({
  name: 'Pin warp solver',
  config,
  initialState: () => ({ scene: null }),
  // A new pin set opens on its own shape: the scene goes back to `create`'s.
  onConfigChange: (next, prev, state) => (next.preset === prev.preset ? state : { scene: null }),
  tools: {
    tools: [
      { id: 'select', label: 'Select', icon: icon('editing:select') },
      { id: 'pin', label: 'Pin Warp', icon: icon('path-tools:pinWarp') },
    ],
    initial: 'pin',
  },
  // Keyed, so a trial still on the scene `create` built (state `null`) builds the new preset's.
  render: (ctx) => <SolverTrial key={ctx.config.preset} ctx={ctx} />,
});

export function PinWarpSolverLabDemo() {
  return (
    <div className={s.frame}>
      <Lab title="Inside the pin warp solver" instruments={[solverInstrument]} />
    </div>
  );
}
