import { useEffect, useRef, useState } from 'react';
import { asNodeId, nodeShapesOf, renderSceneToPixels, SceneCanvas, useScene, warmRender } from '@weasel-js/core';
import { registerCanvasFont } from '@weasel-js/font';
import { move, pick } from '@weasel-js/editing/presets';
import { solid } from '@weasel-js/paint';
import { createTextPreset, TEXT_PAINTER, type TextNodeData } from '@weasel-js/text-tools';

const W = 480, H = 340;
const FEATURES = [pick, move, createTextPreset({ editor: false })];

type Box = [x: number, y: number, width: number, height: number];
const mark = (id: string, [x, y, width, height]: Box, color: string, data?: Partial<TextNodeData>, rotation = 0) => ({
  id: asNodeId(id),
  kind: 'mark' as const,
  layer: 'default' as const,
  pose: { x, y, width, height, rotation },
  data: { fill: { paint: solid(color) }, ...data },
});
const NODES = [
  mark('a', [40, 40, 120, 160], '#7fb069'),
  mark('b', [180, 70, 120, 100], '#4a7fb0'),
  mark('c', [330, 50, 110, 140], '#d4a574'),
  mark('d', [10, 202, 460, 36], '#000', { text: 'WWWWWWWWWWWWWWWW', style: { fontSize: 16 }, verticalAlign: 'bottom' }),
  mark('e', [10, 4, 460, 32], '#000', { text: 'Dynamic SDF 123', style: { fontFamily: 'Arial', fontSize: 22 } }),
  mark('spun', [40, 260, 60, 60], '#b04a7f', undefined, Math.PI / 4),
  mark('dimmed', [200, 260, 160, 60], '#000000'),
];

// Passed to both renders, so the export matches the canvas.
const ALPHA_FOR = (id: string): number => (id === 'dimmed' ? 0.25 : 1);

export function RenderToPixelsDemo() {
  const scene = useScene<Partial<TextNodeData>, 'default'>({ systemLayers: [{ id: 'default' }], initial: NODES });
  const outRef = useRef<HTMLCanvasElement>(null);
  const [readout, setReadout] = useState('rendering…');

  useEffect(() => {
    // Arial ships no glyph atlas, so its glyphs are made from the browser's font. The enrollment is
    // process-wide, so it is released on the way out.
    const releaseArial = registerCanvasFont('Arial');
    // The headless render paints through the scene's own registry, not the canvas's presets.
    const unregister = nodeShapesOf(scene).register(TEXT_PAINTER);
    return () => { unregister(); releaseArial(); };
  }, [scene]);

  const version = scene.getVersion();
  useEffect(() => {
    // Uneven on purpose, like the dots of a label printer.
    const opts = {
      scene,
      sourceRect: { x: 0, y: 0, width: W, height: H },
      scale: { x: 2, y: 1 },
      background: '#ffffff',
      alphaFor: ALPHA_FOR,
    } as const;
    let live = true;
    // The render is synchronous, so a font or paint kind still loading would draw nothing. A load that fails is
    // reported rather than rendered without.
    void warmRender({ render: opts }).then(() => {
      if (!live) return;
      const first = renderSceneToPixels(opts);
      const second = renderSceneToPixels(opts);
      const identical =
        first.data.length === second.data.length &&
        first.data.every((v, i) => v === second.data[i]);

      const out = outRef.current;
      if (out) {
        out.width = first.width;
        out.height = first.height;
        out.getContext('2d')?.putImageData(
          new ImageData(Uint8ClampedArray.from(first.data), first.width, first.height), 0, 0);
      }
      setReadout(`${first.width}×${first.height} px, rendered twice, identical: ${identical ? 'yes' : 'no'}`);
    }).catch((err: unknown) => {
      if (live) setReadout(`render failed: ${err instanceof Error ? err.message : String(err)}`);
    });
    return () => { live = false; };
  }, [scene, version]);

  return (
    <div>
      <SceneCanvas width={W} height={H} className="ckd-canvas" scene={scene} features={FEATURES} alphaFor={ALPHA_FOR} />
      <p data-testid="rtp-readout">{readout}</p>
      <canvas ref={outRef} className="ckd-canvas" data-testid="rtp-output" />
    </div>
  );
}
