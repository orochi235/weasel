import { useState } from 'react';
import { SceneCanvas, WeaselProvider, loadScene } from '@weasel-js/core';
import type { SerializedScene, RectPose } from '@weasel-js/core';
import type { Fill } from '@weasel-js/paint';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import sceneJson from './data/scene.scene.json';
import { DemoStage } from './DemoStage';
import { useSelection } from '@weasel-js/editing';
import { edit, move, pick } from '@weasel-js/editing/presets';
import * as groups from '@weasel-js/editing/groups';

interface NodeData { fill?: Fill; label?: string }

export function SceneDemo() {
  return <WeaselProvider><SceneFromJson /></WeaselProvider>;
}

function SceneFromJson() {
  const [scene] = useState(() =>
    loadScene(sceneJson as unknown as SerializedScene<NodeData, string, RectPose>, {}),
  );
  const selection = useSelection({ scene });

  return (
    <div>
      <ActionBar group={groups.history} />
      <DemoStage width={480} height={320}>
        <SceneCanvas
          features={[pick, move, edit]}
          className="ckd-canvas"
          scene={scene}
          selection={selection}
          backgroundFill={{ color: '#f4e9d8' }}
        />
      </DemoStage>
    </div>
  );
}
