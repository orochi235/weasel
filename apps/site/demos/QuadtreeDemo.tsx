import { useRef } from 'react';
import { axisAlignedBounds, SceneCanvas, useScene, type CanvasHelpers, type RenderLayer } from '@weasel-js/core';
import { move, pick, transform } from '@weasel-js/editing/presets';
import { rectsOverlap, type FramedRect as Bounds } from '@weasel-js/geom';
import { createGridLayer } from '@weasel-js/guides';
import type { Fill } from '@weasel-js/paint';
import type { DrawCommand } from '@weasel-js/renderer';
import { DemoStage } from './DemoStage';

interface Rect { id: string; x: number; y: number; width: number; height: number; fill: Fill }

const GRID = createGridLayer({ spacing: 20, accentEvery: 5 });

const INITIAL: Rect[] = [
  { id: 'a', x:  40, y:  40, width: 120, height:  90, fill: { paint: { color: '#7fb069' } } },
  { id: 'b', x: 220, y:  60, width:  60, height:  60, fill: { paint: { color: '#d4a574' } } },
  { id: 'c', x: 320, y:  40, width: 110, height: 130, fill: { paint: { color: '#a48bd4' } } },
  { id: 'd', x:  60, y: 200, width: 100, height:  80, fill: { paint: { color: '#6ab0c4' } } },
  { id: 'e', x: 220, y: 220, width:  60, height:  40, fill: { paint: { color: '#d47a7a' } } },
  { id: 'f', x: 320, y: 220, width:  90, height: 100, fill: { paint: { color: '#c4b06a' } } },
];

interface Cell { x: number; y: number; width: number; height: number; depth: number; children: Cell[] | null }

const MAX_DEPTH = 5;

/** The quadtree over `boxes`, each tested where it is drawn: a cell splits while more than one overlaps it. */
export function buildTree(root: Bounds, boxes: readonly Bounds[]): Cell {
  const cellAt = (x: number, y: number, width: number, height: number, depth: number, near: readonly Bounds[]): Cell => {
    const inside = near.filter((b) => rectsOverlap(b, { x, y, width, height }));
    const w = width / 2, h = height / 2;
    const splits = inside.length > 1 && depth < MAX_DEPTH;
    return {
      x, y, width, height, depth,
      children: splits
        ? [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([cx, cy]) => cellAt(cx, cy, w, h, depth + 1, inside))
        : null,
    };
  };
  return cellAt(root.x, root.y, root.width, root.height, 0, boxes.map((b) => axisAlignedBounds(b)));
}

/** A cell's outline, thinner the deeper it is, then its children's. */
function outlines({ x, y, width, height, depth, children }: Cell): DrawCommand[] {
  return [
    {
      kind: 'path',
      path: { kind: 'rect', x, y, width, height },
      stroke: { paint: { color: 'rgba(0, 220, 240, 0.7)' }, width: 2.5 - depth * 0.4 },
    },
    ...(children ?? []).flatMap(outlines),
  ];
}

export function QuadtreeDemo() {
  const scene = useScene({ items: INITIAL });
  const helpers = useRef<CanvasHelpers<Rect> | null>(null);
  const quadtree: RenderLayer<unknown> = {
    id: 'quadtree',
    label: 'Quadtree',
    draw: (_data, _view, dims) => {
      // The bounds a drag proposes, not only the committed ones.
      const boxes = [...scene.renderOrder()].map((id) => helpers.current?.getEffectiveBounds(id) ?? scene.get(id)!.data);
      return outlines(buildTree({ x: 0, y: 0, width: dims.width, height: dims.height }, boxes));
    },
  };

  return (
    <DemoStage width={480} height={360}>
      <SceneCanvas
        features={[pick, move, transform]}
        className="ckd-canvas"
        scene={scene}
        helpersRef={helpers}
        layers={{
          grid: { layer: GRID },
          quadtree: { layer: quadtree, after: 'scene' },
        }}
      />
    </DemoStage>
  );
}
