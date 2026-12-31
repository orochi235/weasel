import { SceneCanvas, useScene } from '@weasel-js/core';
import { useRectTool } from '@weasel-js/editing';
import { insert } from '@weasel-js/editing/presets';
import { DemoStage } from './DemoStage';

export function InsertDemo() {
  const scene = useScene({ systemLayers: [{ id: 'default' }] });
  const rect = useRectTool();
  return (
    <DemoStage width={400} height={300}>
      <SceneCanvas
        className="ckd-canvas"
        scene={scene}
        features={[insert]}
        tools={{ rect }}
        defaultActiveTool="rect"
      />
    </DemoStage>
  );
}
