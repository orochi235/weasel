import { asNodeId, SceneCanvas, useScene, WeaselProvider } from '@weasel-js/core';
import { solid } from '@weasel-js/paint';
import { usePencilTool } from '@weasel-js/path-tools';
import { stickyData } from '@weasel-js/text-tools';
import { whiteboard } from '@weasel-js/text-tools/presets';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { DemoStage } from './DemoStage';

const note = (id: string, x: number, y: number, text: string, color: string) => ({
  id: asNodeId(id),
  kind: 'mark' as const,
  layer: 'default' as const,
  pose: { x, y, width: 150, height: 150 },
  data: stickyData({ text, background: { paint: solid(color) } }),
});

const INITIAL = [
  note('a', 40, 40, 'Ideas', '#fff1a6ff'),
  note('b', 230, 90, 'Questions', '#c8ecffff'),
];

export function WhiteboardDemo() {
  const pencil = usePencilTool();
  const scene = useScene({ systemLayers: [{ id: 'default' }], initial: INITIAL });
  return (
    <WeaselProvider>
      <div className="ckd-demo">
        <ToolPalette orientation="horizontal" />
        <DemoStage width={560} height={360}>
          <SceneCanvas
            className="ckd-canvas"
            backgroundFill={{ color: '#f4f1ea' }}
            scene={scene}
            selection={{ mode: 'multiple' }}
            features={[whiteboard]}
            tools={{ pencil }}
          />
        </DemoStage>
      </div>
    </WeaselProvider>
  );
}
