import { solid, type Fill } from '@weasel-js/paint';
import { createScene } from '@weasel-js/core';
import type { AddNodeSpec, RectPose } from '@weasel-js/core';
import type { UnitSystem } from '@weasel-js/quantity';
import { createGridLayer } from '@weasel-js/guides';
import { useMemo } from 'react';
import {
  defineInstrument,
  f,
  type RenderContext,
  type SceneTrialState,
  TrialSceneCanvas,
  useTrialScene,
} from '@weasel-js/labkit';
import * as presets from '@weasel-js/editing/presets';

interface NodeData {
  fill: Fill;
}
type Pose = RectPose;
type LayerId = 'default';
type StubState = SceneTrialState<NodeData, LayerId, Pose>;
interface StubConfig {
  showGrid: boolean;
}

const UNITS: UnitSystem = { base: 'px', units: { px: 1 } };
const SYSTEM_LAYERS = [{ id: 'default' as const }];
export const INITIAL_NODES: readonly AddNodeSpec<NodeData, LayerId, Pose>[] = [
  {
    kind: 'mark',
    layer: 'default',
    pose: { x: 120, y: 80, width: 120, height: 80 },
    data: { fill: { paint: solid('#7fb069') } },
  },
];

const createStubScene = () =>
  createScene<NodeData, LayerId, Pose>({ systemLayers: SYSTEM_LAYERS, initial: INITIAL_NODES });

function Body({ ctx }: { ctx: RenderContext<StubState, StubConfig> }) {
  const scene = useTrialScene(ctx, createStubScene);
  const { showGrid } = ctx.config;
  const layers = useMemo(
    () => ({
      grid: showGrid
        ? {
            layer: createGridLayer({
              spacing: { value: 20, unit: 'px' },
              unitSystem: UNITS,
              bounds: () => ({ x: 0, y: 0, width: 2000, height: 2000 }),
              accentEvery: 5,
            }),
          }
        : null,
    }),
    [showGrid],
  );

  return (
    <TrialSceneCanvas
      features={[presets.pick, presets.move, presets.transform]}
      scene={scene}
      trial={ctx.trial}
      layers={layers}
    />
  );
}

export const StubInstrument = defineInstrument<StubState, StubConfig>({
  name: 'Stub',
  config: f.schema({ showGrid: f.boolean(true) }),
  initialState: () => ({ scene: null }),
  render: (ctx) => <Body ctx={ctx} />,
});
