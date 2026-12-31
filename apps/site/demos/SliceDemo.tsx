import { pathNode, SceneCanvas, useScene, WeaselProvider } from '@weasel-js/core';
import { edit, move, pick } from '@weasel-js/editing/presets';
import { ellipsePath, rectPath, starPath, type Path } from '@weasel-js/geom';
import { solid } from '@weasel-js/paint';
import { useSliceTool } from '@weasel-js/path-tools';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { DemoStage } from './DemoStage';

// Stroked, so the edge a cut leaves shows between two pieces of one color.
const shape = (id: string, path: Path, color: string) =>
  pathNode(id, path, { fill: { paint: solid(color) }, stroke: { paint: solid('#1a130d'), width: 1.5 } });

const INITIAL = [
  shape('rect', rectPath(40, 60, 160, 200), '#7ab8d4'),
  shape('disc', ellipsePath({ x: 230, y: 40, width: 120, height: 120 }), '#d4a574'),
  shape('star', starPath({ x: 370, y: 220 }, 80, 5, 36, -Math.PI / 2), '#a48bd4'),
];

export function SliceDemo() {
  const slice = useSliceTool();
  const scene = useScene({ systemLayers: [{ id: 'default' }], initial: INITIAL });
  return (
    <WeaselProvider>
      <div className="ckd-demo">
        <ToolPalette orientation="horizontal" />
        <DemoStage width={480} height={320}>
          <SceneCanvas
            className="ckd-canvas"
            scene={scene}
            selection={{ mode: 'multiple' }}
            features={[pick, move, edit]}
            tools={{ slice }}
            defaultActiveTool="slice"
          />
        </DemoStage>
      </div>
    </WeaselProvider>
  );
}
