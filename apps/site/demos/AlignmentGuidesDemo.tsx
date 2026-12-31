import { SceneCanvas, useScene, WeaselProvider } from '@weasel-js/core';
import { move, pick, shapeToolsOffered, view } from '@weasel-js/editing/presets';
import { alignmentSnapSource, spacingSnapSource } from '@weasel-js/guides';
import { solid } from '@weasel-js/paint';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { DemoStage } from './DemoStage';

const W = 460, H = 320;
const COLOR = '#e0397f';
const SNAP = {
  sources: [
    alignmentSnapSource({ page: { x: 0, y: 0, width: W, height: H }, color: COLOR }),
    spacingSnapSource({ color: COLOR }),
  ],
};

const RECTS = [
  { id: 'a', x: 30, y: 50, width: 70, height: 60, fill: { paint: solid('#7fb069') } },
  { id: 'd', x: 140, y: 40, width: 50, height: 60, fill: { paint: solid('#d9c36f') } },
  { id: 'b', x: 300, y: 130, width: 80, height: 80, fill: { paint: solid('#d98f6f') } },
  { id: 'c', x: 150, y: 230, width: 120, height: 50, fill: { paint: solid('#6f9fd9') } },
  { id: 'drag', x: 240, y: 60, width: 70, height: 70, fill: { paint: solid('#b07fd0') } },
];

export function AlignmentGuidesDemo() {
  const scene = useScene({ items: RECTS });

  return (
    <WeaselProvider>
      <div className="ckd-demo">
        <ToolPalette orientation="horizontal" />
        <DemoStage width={W} height={H}>
          <SceneCanvas
            className="ckd-canvas"
            features={[view, pick, move, shapeToolsOffered]}
            defaultTools={['rect']}
            scene={scene}
            // Several rects at once snap as the box around them all.
            selection={{ mode: 'multiple' }}
            snap={SNAP}
          />
        </DemoStage>
      </div>
    </WeaselProvider>
  );
}
