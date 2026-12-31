import { useEffect, useState } from 'react';
import { autoSkin, type Skeleton, type Skin } from '@weasel-js/animator';
import { solid, type Fill, type Stroke } from '@weasel-js/paint';
import { polygonFromPoints, type Path } from '@weasel-js/geom';
import { asNodeId, dataRestPath, pathNode, SceneCanvas, useRigNode, WeaselProvider, useScene } from '@weasel-js/core';
import * as pathTools from '@weasel-js/path-tools/presets';
import { createRigEditState, useRigTools } from '@weasel-js/rig';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { Button } from '@weasel-js/ui/components/Button';
import { DemoStage } from './DemoStage';
import { pick } from '@weasel-js/editing/presets';
import * as groups from '@weasel-js/editing/groups';

type Data = { skeleton?: Skeleton; skin?: Skin; path?: Path; fill?: Fill | null; stroke?: Stroke };

const RIG = asNodeId('arm');
const bone = (name: string, parent: string | null, x: number, y: number) => (
  { name, parent, bind: { x, y, rotation: 0, scaleX: 1, scaleY: 1 } }
);
// The skeleton and the sleeve are both kept in the rig node's frame: two 180-long bones along +x.
const ARM: Skeleton = { joints: [bone('shoulder', null, 40, 50), bone('elbow', 'shoulder', 180, 0), bone('wrist', 'elbow', 180, 0)] };
const SLEEVE_PATH = polygonFromPoints([
  ...Array.from({ length: 19 }, (_, i) => ({ x: 40 + i * 20, y: 32 })),
  ...Array.from({ length: 19 }, (_, i) => ({ x: 400 - i * 20, y: 68 })),
]);
const SLEEVE = pathNode<Data>('sleeve', SLEEVE_PATH, {
  fill: { paint: solid('#d4a574') },
  stroke: { paint: solid('#2b2118'), width: 3, join: 'round' },
  skin: autoSkin(SLEEVE_PATH, ARM),
}, { parent: RIG });

export function RigToolsDemo() {
  return <WeaselProvider><RigTools /></WeaselProvider>;
}

function RigTools() {
  const scene = useScene<Data, 'default'>({
    systemLayers: [{ id: 'default' }],
    initial: [
      { id: RIG, kind: 'group', layer: 'default', pose: { x: 80, y: 180, width: 440, height: 100 }, data: { skeleton: ARM, fill: null } },
      SLEEVE,
    ],
  });
  const [bend, setBend] = useState(0);
  const [state] = useState(createRigEditState);
  // The tools edit the one arm whatever is selected, and share their joint and the
  // stroke being painted with `useRigNode`, which shows the stroke as it goes.
  const tools = useRigTools({ scene, rig: () => RIG, state });

  const rig = useRigNode({ scene, node: RIG, painting: state });
  useEffect(() => {
    // Every root keeps its bind rotation, the first or one drawn later; the bend turns the joints under them.
    const bent = rig.skeleton.joints.filter((j) => j.parent !== null);
    rig.pose(Object.fromEntries(bent.map((j) => [j.name, { rotation: -bend }])));
  }, [rig, bend]);

  const reweigh = () => {
    const arm = scene.get(RIG)!, sleeve = scene.get(SLEEVE.id)!;
    const skin = autoSkin(dataRestPath(sleeve)!, arm.data.skeleton!);
    scene.update(sleeve.id, { data: { ...sleeve.data, skin } });
  };

  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <Field orientation="row" className="ckd-field" label="bend" output={<span className="ckd-readout">{bend.toFixed(2)}</span>}>
          <InlineRange
            min={0} max={1.4} step={0.01}
            value={bend} onChange={(e) => setBend(Number(e.target.value))}
          />
        </Field>
        <Button onClick={reweigh}>weigh from bones</Button>
        <ActionBar group={groups.history} />
      </div>
      <DemoStage width={600} height={320}>
        <SceneCanvas
          className="ckd-canvas"
          scene={scene}
          features={[pick, pathTools.paths]}
          tools={tools}
          claimKeys
        />
      </DemoStage>
    </div>
  );
}
