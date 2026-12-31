/**
 * Four scenes, each with its own `PoseDescriptor`, take the same corner drag: the gesture runs on
 * `useHandleDrag` and the demo routes it to all four. The canvases take no `features`, since the
 * broken resize math in `rotatedResize/math.ts` is the point and the kit's resize action only does
 * the right one.
 */
import { useState } from 'react';
import { asNodeId, rotatedRectContainsPoint, rotatePoint, useScene } from '@weasel-js/core';
import type { ResizeAnchor } from '@weasel-js/routing';
import { useHandleDrag, type HandleDragPoint } from '@weasel-js/routing/react';
import {
  fixedCornerWorld, hitCornerAnchor, INITIAL_GREEN, INITIAL_ORANGE, INITIAL_PURPLE, INITIAL_TEAL,
  PANEL_IDS, PROJECTIONS, runResize, type PanelId, type Rect,
} from './rotatedResize/math';
import { MedianPanel, Panel, StackedOverlayPanel } from './rotatedResize/panels';
import './RotatedResizeMathDemo.css';

type Poses = Record<PanelId, Rect>;

interface Drag {
  /** The corner a resize pins; null while the body moves. */
  anchor: ResizeAnchor | null;
  from: HandleDragPoint;
  start: Poses;
  /** Where the pointer has brought them. */
  poses: Poses;
}

const TITLES: Record<PanelId, string> = {
  green: 'Full math (drag me)',
  orange: 'No projection: distorts',
  purple: 'No correction: the fixed corner drifts',
  teal: 'Coupled rotation: turns as it resizes',
};
const RECT = asNodeId('a');

const posesFor = (pose: (panel: PanelId) => Rect): Poses =>
  ({ green: pose('green'), orange: pose('orange'), purple: pose('purple'), teal: pose('teal') });

/** Every panel's pose with the pointer at `pt`: the preview and the commit both read this. */
function posesAt({ anchor, from, start }: Drag, pt: HandleDragPoint): Poses {
  const dx = pt.x - from.x, dy = pt.y - from.y;
  return posesFor((panel) => {
    const p = start[panel];
    return anchor ? runResize(PROJECTIONS[panel], p, anchor, dx, dy) : { ...p, x: p.x + dx, y: p.y + dy };
  });
}

export function RotatedResizeMathDemo() {
  const scenes = {
    green: useScene<Rect>({ items: [INITIAL_GREEN] }),
    orange: useScene<Rect>({ items: [INITIAL_ORANGE] }),
    purple: useScene<Rect>({ items: [INITIAL_PURPLE] }),
    teal: useScene<Rect>({ items: [INITIAL_TEAL] }),
  };
  const committed = (panel: PanelId): Rect => scenes[panel].get(RECT)!.pose;

  const [drag, setDrag] = useState<Drag | null>(null);
  // The corner the last committed resize pinned, so the ledger still reads that corner after the
  // release; a canceled or unmoved press leaves it alone.
  const [lastAnchor, setLastAnchor] = useState<ResizeAnchor>({ x: 'min', y: 'min' });

  const { onPointerDown } = useHandleDrag<HTMLDivElement>({
    // Coords are canvas-local; the wrapper also holds the caption and ghosts.
    getRect: (wrapper) => wrapper.querySelector('canvas') ?? wrapper,
    onStart: (from) => {
      const green = committed('green');
      const cx = green.x + green.width / 2, cy = green.y + green.height / 2;
      const anchor = hitCornerAnchor(green, rotatePoint(from.x, from.y, cx, cy, -green.rotation));
      if (!anchor && !rotatedRectContainsPoint(green, from.x, from.y)) return;
      // A resize starts every panel from green's committed rect, so each one compares the four
      // descriptors on the same rectangle rather than compounding its own earlier error. A body drag
      // changes no size, so it moves each panel from where it is and keeps the last comparison visible.
      const start = posesFor((panel) => (anchor ? { ...green, color: committed(panel).color } : committed(panel)));
      setDrag({ anchor, from, start, poses: start });
    },
    onMove: (pt) => setDrag((d) => d && { ...d, poses: posesAt(d, pt) }),
    onEnd: ({ moved, point }) => {
      if (moved && drag) {
        if (drag.anchor) setLastAnchor(drag.anchor);
        const poses = posesAt(drag, point);
        for (const panel of PANEL_IDS) scenes[panel].setPose(RECT, poses[panel]);
      }
      setDrag(null);
    },
    onCancel: () => setDrag(null),
  });

  const shown = drag?.poses ?? posesFor(committed);
  return (
    <div className="rrmd-grid">
      {PANEL_IDS.map((panel) => (
        <Panel
          key={panel}
          title={TITLES[panel]}
          scene={scenes[panel]}
          committed={committed(panel)}
          livePose={drag && shown[panel]}
          fixedOrigin={drag?.anchor ? fixedCornerWorld(drag.start.green, drag.anchor) : null}
          ledgerAnchor={drag?.anchor ?? lastAnchor}
          onPointerDown={panel === 'green' ? onPointerDown : undefined}
        />
      ))}
      <StackedOverlayPanel poses={shown} />
      <MedianPanel orange={shown.orange} purple={shown.purple} teal={shown.teal} />
    </div>
  );
}
