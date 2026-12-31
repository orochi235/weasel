import { SceneCanvas, useScene, WeaselProvider } from '@weasel-js/core';
import { KIT_TOOL_IDS } from '@weasel-js/editing';
import { pick, shapeToolsOffered } from '@weasel-js/editing/presets';
import { usePencilTool, usePenTool, useSliceTool } from '@weasel-js/path-tools';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { DemoStage } from './DemoStage';

export function ShapeToolsDemo() {
  const pen = usePenTool();
  const pencil = usePencilTool();
  const slice = useSliceTool();
  const scene = useScene({ systemLayers: [{ id: 'default' }] });

  return (
    <WeaselProvider>
      <div className="ckd-demo">
        <ToolPalette orientation="horizontal" />
        <DemoStage width={600} height={400}>
          <SceneCanvas
            className="ckd-canvas"
            scene={scene}
            selection={{ mode: 'multiple' }}
            features={[pick, shapeToolsOffered]}
            defaultTools={KIT_TOOL_IDS}
            tools={{ pen, pencil, slice }}
          />
        </DemoStage>
      </div>
    </WeaselProvider>
  );
}
