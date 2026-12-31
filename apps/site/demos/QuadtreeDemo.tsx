import { useRef } from 'react';
import { rotatedRectCorners, SceneCanvas, useScene } from '@weasel-js/core';
import { createGridLayer } from '@weasel-js/guides';
import type { CanvasHelpers, Dims, RenderLayer } from '@weasel-js/core';
import type { Fill } from '@weasel-js/paint';
import type { DrawCommand } from '@weasel-js/renderer';
import { DemoStage } from './DemoStage';
import { move, pick, transform } from '@weasel-js/editing/presets';
import { rectsOverlap, type FramedRect as Bounds } from '@weasel-js/geom';

interface Rect { id: string; x: number; y: number; width: number; height: number; fill: Fill }

const W = 480, H = 360;
const GRID = createGridLayer({ spacing: 20, accentEvery: 5 });

const INITIAL: Rect[] = [
  { id: 'a', x:  40, y:  40, width: 120, height:  90, fill: { paint: { color: '#7fb069' } } },
  { id: 'b', x: 220, y:  60, width:  60, height:  60, fill: { paint: { color: '#d4a574' } } },
  { id: 'c', x: 320, y:  40, width: 110, height: 130, fill: { paint: { color: '#a48bd4' } } },
  { id: 'd', x:  60, y: 200, width: 100, height:  80, fill: { paint: { color: '#6ab0c4' } } },
  { id: 'e', x: 220, y: 220, width:  60, height:  40, fill: { paint: { color: '#d47a7a' } } },
  { id: 'f', x: 320, y: 220, width:  90, height: 100, fill: { paint: { color: '#c4b06a' } } },
];

// --- Quadtree (demo-local; no scene-graph integration). Builds fresh on each
// draw from the current rect AABBs and renders the cell boundaries. ---

interface QuadNode { x: number; y: number; width: number; height: number; depth: number; children: QuadNode[] | null }

const MAX_DEPTH = 5;

/** The axis-aligned box around `b` as it is drawn: its corners turned through its rotation and transform. */
function drawnAabb(b: Bounds): Bounds {
  if (!b.rotation && !b.transform) return b;
  const corners = rotatedRectCorners({ ...b, rotation: b.rotation ?? 0 });
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** The quadtree over `boxes`, each tested where it is drawn: a cell splits while more than one overlaps it. */
export function buildTree(bounds: Bounds, boxes: readonly Bounds[]): QuadNode {
  const root: QuadNode = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, depth: 0, children: null };
  const drawn = boxes.map(drawnAabb);
  function visit(node: QuadNode) {
    if (node.depth >= MAX_DEPTH) return;
    let count = 0;
    for (const r of drawn) if (rectsOverlap(r, node)) { count++; if (count > 1) break; }
    if (count <= 1) return;
    const hw = node.width / 2;
    const hh = node.height / 2;
    const d = node.depth + 1;
    node.children = [
      { x: node.x,      y: node.y,      width: hw, height: hh, depth: d, children: null },
      { x: node.x + hw, y: node.y,      width: hw, height: hh, depth: d, children: null },
      { x: node.x,      y: node.y + hh, width: hw, height: hh, depth: d, children: null },
      { x: node.x + hw, y: node.y + hh, width: hw, height: hh, depth: d, children: null },
    ];
    for (const c of node.children) visit(c);
  }
  visit(root);
  return root;
}

function createQuadtreeLayer(
  getRects: () => Rect[],
  helpersRef: React.RefObject<CanvasHelpers<Rect> | null>,
): RenderLayer<unknown> {
  const buildLiveTree = (dims: Dims) => {
    const live = helpersRef.current;
    const boxes = getRects().map((r) => live?.getEffectiveBounds(r.id) ?? r);
    return buildTree({ x: 0, y: 0, ...dims }, boxes);
  };
  return {
    id: 'quadtree',
    label: 'Quadtree',
    draw: (_data, _view, dims) => {
      const tree = buildLiveTree(dims);
      const cmds: DrawCommand[] = [];
      // Every cell draws its outline, so a split shows through its leaves' edges.
      function walk(n: QuadNode) {
        const width = Math.max(0.5, 2.5 - n.depth * 0.4);
        cmds.push({
          kind: 'path',
          path: { kind: 'rect', x: n.x, y: n.y, width: n.width, height: n.height },
          stroke: { paint: { color: 'rgba(0, 220, 240, 0.7)' }, width },
        });
        for (const c of n.children ?? []) walk(c);
      }
      walk(tree);
      return cmds;
    },
  };
}

export function QuadtreeDemo() {
  const scene = useScene({ items: INITIAL });
  const helpersRef = useRef<CanvasHelpers<Rect> | null>(null);

  return (
    <DemoStage width={W} height={H}>
      <SceneCanvas
        features={[pick, move, transform]}
        className="ckd-canvas"
        scene={scene}
        helpersRef={helpersRef}
        layers={{
          grid: { layer: GRID },
          quadtree: {
            layer: createQuadtreeLayer(
              () => [...scene.renderOrder()].map((id) => scene.get(id)!.data),
              helpersRef,
            ),
            after: 'scene',
          },
        }}
      />
    </DemoStage>
  );
}
