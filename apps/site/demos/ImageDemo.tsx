import { asNodeId, SceneCanvas, useScene, WeaselProvider } from '@weasel-js/core';
import { useImageTool } from '@weasel-js/editing';
import { insert, move, pick } from '@weasel-js/editing/presets';
import type { ImageNodeData } from '@weasel-js/renderer';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { DemoStage } from './DemoStage';

/** A small picture as text: an SVG in a `data:` URI. */
const swatch = (fill: string): string =>
  'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60">`
    + `<rect width="80" height="60" fill="${fill}"/>`
    + `<circle cx="40" cy="30" r="18" fill="#fff" opacity="0.85"/></svg>`,
  );

const picture = (id: string, x: number, y: number, src: string) => ({
  id: asNodeId(id),
  kind: 'mark' as const,
  layer: 'default' as const,
  pose: { x, y, width: 160, height: 120 },
  data: { image: { src } },
});

const INITIAL = [
  picture('green', 60, 50, swatch('#7fb069')),
  picture('purple', 300, 130, swatch('#a48bd4')),
  // Not a picture, so it fails to load.
  picture('broken', 80, 230, 'data:image/png,'),
];

export function ImageDemo() {
  const scene = useScene<ImageNodeData, 'default'>({ systemLayers: [{ id: 'default' }], initial: INITIAL });
  const image = useImageTool({ src: swatch('#d4a574') });

  return (
    <WeaselProvider>
      <div className="ckd-demo">
        <ToolPalette orientation="horizontal" />
        <DemoStage width={600} height={400}>
          <SceneCanvas
            className="ckd-canvas"
            scene={scene}
            selection={{ mode: 'multiple' }}
            features={[pick, move, insert]}
            tools={{ image }}
          />
        </DemoStage>
      </div>
    </WeaselProvider>
  );
}
