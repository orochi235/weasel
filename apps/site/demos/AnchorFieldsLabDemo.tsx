import { solid } from '@weasel-js/paint';
import { asNodeId, createScene, type RectPose, pathNode } from '@weasel-js/core';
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
import { FloatingPanel } from '@weasel-js/ui/components/FloatingPanel';
import { AnchorFields } from '@weasel-js/ui-canvas/components/inspector/AnchorFields';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { icon } from '../icons.gen';
import { useSelection } from '@weasel-js/editing';
import { move, pick } from '@weasel-js/editing/presets';

/** Document units: points, 72 to the inch. */
const UNITS = { pt: 1, in: 72, mm: 72 / 25.4 };

const config = f.schema({
  handles: f.enum<'xy' | 'polar'>('xy', [
    { value: 'xy', label: 'X / Y' },
    { value: 'polar', label: 'Angle / length' },
  ]).toggle().label('Handles as'),
});
type Config = ConfigOf<typeof config>;
type State = SceneTrialState<unknown, 'default', RectPose>;

/** A leaf: two anchors, joined by a curve either side. */
const LEAF = 'M100 200 C140 110 260 90 340 120 C300 190 200 240 100 200 Z';

const createLabScene = () => {
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    initial: [pathNode('leaf', LEAF, { fill: { paint: solid('#a8d5a2') }, stroke: { paint: solid('#3f7a3a'), width: 2 } })],
  });
  // Selected here, not seeded by the hook, so a Reset selects the leaf that path edit reopens.
  scene.setSelection([asNodeId('leaf')]);
  return scene;
};

/** Opens in path edit with both anchors selected, so X and Y differ between them and read Mixed. */
const OPENING = { id: 'leaf', anchors: [0, 1] };

function FieldsTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const scene = useTrialScene(ctx, createLabScene);
  const selection = useSelection({ mode: 'multiple', scene });
  return (
    <>
      <TrialSceneCanvas
        features={[pick, move, pathTools.paths]}
        scene={scene}
        selection={selection}
        trial={ctx.trial}
        defaultPathEdit={OPENING}
      />
      <FloatingPanel anchor="top-right">
        <AnchorFields
          accepts={UNITS}
          unit="pt"
          handleCoords={ctx.config.handles}
          onHandleCoordsChange={(next) => ctx.setConfig('handles', next)}
          emptyState={<em>Select anchors to see their numbers</em>}
        />
      </FloatingPanel>
    </>
  );
}

const fieldsInstrument = defineInstrument<State, Config>({
  name: 'Anchor fields',
  config,
  initialState: () => ({ scene: null }),
  tools: { tools: [{ id: 'select', label: 'Select', icon: icon('editing:select') }] },
  render: (ctx) => <FieldsTrial ctx={ctx} />,
});

export function AnchorFieldsLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Anchor numbers" instruments={[fieldsInstrument]} />
    </div>
  );
}
