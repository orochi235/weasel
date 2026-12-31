import { asNodeId, SceneCanvas, useScene } from '@weasel-js/core';
import { select, view } from '@weasel-js/editing/presets';
import { solid } from '@weasel-js/paint';
import type { TextNodeData } from '@weasel-js/text-tools';
import { text } from '@weasel-js/text-tools/presets';
import { DemoStage } from './DemoStage';

const COLS = 8, ROWS = 6;
const HUES = ['#e8eef7', '#eef5e8', '#f7efe6', '#f3e8f5'];
const INK = { paint: solid('#1c1c1c') };

/** A titled group of four labeled cards. */
function container(row: number, col: number) {
  const id = asNodeId(`g${row}-${col}`);
  const inside = { kind: 'mark' as const, layer: 'main' as const, parent: id };
  return [
    {
      id, kind: 'group' as const, layer: 'main' as const,
      pose: { x: col * 220, y: row * 220, width: 180, height: 180 },
      data: { background: { paint: solid(HUES[(row + col) % HUES.length]) } },
    },
    {
      ...inside, pose: { x: 10, y: 8, width: 160, height: 24 },
      data: { text: `Service ${row * COLS + col + 1}`, style: { fontSize: 18, fontWeight: 600 }, fill: INK },
    },
    ...[0, 1, 2, 3].flatMap((k) => {
      const x = 10 + (k % 2) * 85, y = 44 + Math.floor(k / 2) * 66;
      return [
        { ...inside, pose: { x, y, width: 75, height: 56 }, data: { fill: { paint: solid('#ffffff') } } },
        {
          ...inside, pose: { x: x + 6, y: y + 6, width: 63, height: 44 },
          data: { text: `worker ${k + 1}\nqueue ${(row + col + k) % 7}`, style: { fontSize: 11 }, fill: INK },
        },
      ];
    }),
  ];
}

const DIAGRAM = Array.from({ length: ROWS * COLS }, (_, i) => container(Math.floor(i / COLS), i % COLS)).flat();

// A group under 60 device pixels draws as its box, its children not visited. Each change of drawing fades in.
const LAYERS = { scene: { lod: { collapseBelowPx: 60, fadeMs: 150 } } };
const WHEEL_ZOOM = { pan: false, zoom: { wheel: 'plain' } } as const;

export function LevelOfDetailDemo() {
  const scene = useScene<Partial<TextNodeData>, 'main'>({ systemLayers: [{ id: 'main' }], initial: DIAGRAM });
  return (
    <DemoStage width={640} height={400}>
      <SceneCanvas
        className="ckd-canvas"
        backgroundFill={{ color: '#ffffff' }}
        scene={scene}
        features={[select, view, text]}
        defaultView={{ x: -20, y: -20, scale: { x: 0.9, y: 0.9 } }}
        layers={LAYERS}
        viewport={WHEEL_ZOOM}
      />
    </DemoStage>
  );
}
