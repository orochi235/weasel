import { solid } from '@weasel-js/paint';
import { asNodeId, createScene, type RectPose, pathNode } from '@weasel-js/core';
import type { ActionTunings } from '@weasel-js/routing';
import { PathBuilder, type PolygonPath } from '@weasel-js/geom';
import { DEFAULT_BRIDGE_TENSION, usePenTool } from '@weasel-js/path-tools';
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
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { useMemo } from 'react';
import { PathLabStage } from './pathLab/pathLab';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { icon } from '../icons.gen';
import { draw } from '@weasel-js/editing/presets';
import * as groups from '@weasel-js/editing/groups';

const FEATURES = [draw, pathTools.paths, pathTools.bridge] as const;

const config = f.schema({
  tension: f.number(DEFAULT_BRIDGE_TENSION).range(0, 1.5).step(0.05).label('Tension'),
});
type Config = ConfigOf<typeof config>;
type State = SceneTrialState<unknown, 'default', RectPose>;

function openPath(id: string, path: PolygonPath, color: string) {
  return pathNode(id, path, { stroke: { paint: solid(color), width: 3 } });
}

/** The two paths the lab opens on, both selected, their facing ends apart. */
const BRIDGE_SEED = ['arc', 'hook'] as const;

const createLabScene = () => {
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    initial: [
      openPath('arc', new PathBuilder().moveTo(60, 300).curveTo(60, 160, 200, 120, 260, 180).build(), '#4a7fd4'),
      openPath('hook', new PathBuilder().moveTo(420, 120).lineTo(420, 260).curveTo(420, 330, 520, 330, 540, 260).build(), '#7fb069'),
      openPath('wire', new PathBuilder().moveTo(120, 400).curveTo(200, 360, 260, 440, 340, 400).build(), '#a48bd4'),
    ],
  });
  scene.setSelection(BRIDGE_SEED.map(asNodeId));
  return scene;
};

function BridgeTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const pen = usePenTool();
  const scene = useTrialScene(ctx, createLabScene);
  const { tension } = ctx.config;
  const tune = useMemo<ActionTunings>(() => ({
    bridgePaths: { params: { tension } },
    bridgeAnchors: { params: { tension } },
  }), [tension]);
  const selectionOptions = useMemo(() => ({ mode: 'multiple' as const }), []);

  return (
    <PathLabStage bar={<><ActionBar group={groups.path} /><ActionBar group={groups.anchors} /></>}>
      <TrialSceneCanvas
        features={FEATURES}
        tools={{ pen }}
        scene={scene}
        trial={ctx.trial}
        tune={tune}
        selection={selectionOptions}
      />
    </PathLabStage>
  );
}

const bridgeInstrument = defineInstrument<State, Config>({
  name: 'Bridge',
  config,
  initialState: () => ({ scene: null }),
  tools: {
    tools: [
      { id: 'select', label: 'Select', icon: icon('editing:select') },
      { id: 'pen', label: 'Pen', icon: icon('core:pen') },
    ],
  },
  render: (ctx) => <BridgeTrial ctx={ctx} />,
});

export function BridgeLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Bridge" instruments={[bridgeInstrument]} />
    </div>
  );
}
