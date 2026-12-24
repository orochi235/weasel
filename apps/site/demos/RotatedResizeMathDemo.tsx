/**
 * Four scenes, each with its own `PoseDescriptor`, take the same corner drag: the gesture runs on
 * `useHandleDrag` and the demo routes it to all four. The canvases take no `features`, since the
 * broken resize math in `rotatedResize/math.ts` is the point and the kit's resize action only does
 * the right one.
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { useHandleDrag, type HandleDragEnd, type HandleDragPoint } from '@weasel-js/routing/react';
import {
  clientToCanvas,
  contentBoxOf,
  rotatedRectContainsPoint,
  rotatePoint,
  useScene,
  asNodeId,
} from '@weasel-js/core';
import type { ResizeAnchor } from '@weasel-js/core';
import {
  fixedCornerWorld, hitCornerAnchor, INITIAL_GREEN, INITIAL_ORANGE, INITIAL_PURPLE, INITIAL_TEAL,
  PANEL_IDS, PROJECTIONS, runResize, type PanelId, type Rect,
} from './rotatedResize/math';
import { MedianPanel, Panel, StackedOverlayPanel } from './rotatedResize/panels';
import './RotatedResizeMathDemo.css';

interface DragState {
  anchor: ResizeAnchor | null;  // null = body-translate
  startPt: { x: number; y: number };
  startPoses: Record<PanelId, Rect>;
}

/** Every panel's pose with the pointer at `pt`: the preview and the commit both read this. */
function posesAt(drag: DragState, pt: HandleDragPoint): Record<PanelId, Rect> {
  const dx = pt.x - drag.startPt.x;
  const dy = pt.y - drag.startPt.y;
  const next = { ...drag.startPoses };
  for (const panel of PANEL_IDS) {
    const p = drag.startPoses[panel];
    next[panel] = drag.anchor
      ? runResize(PROJECTIONS[panel], p, drag.anchor, dx, dy)
      : { ...p, x: p.x + dx, y: p.y + dy };
  }
  return next;
}

export function RotatedResizeMathDemo() {
  const greenScene = useScene<Rect>({ items: [INITIAL_GREEN] });
  const orangeScene = useScene<Rect>({ items: [INITIAL_ORANGE] });
  const purpleScene = useScene<Rect>({ items: [INITIAL_PURPLE] });
  const tealScene = useScene<Rect>({ items: [INITIAL_TEAL] });

  const scenes: Record<PanelId, ReturnType<typeof useScene<Rect>>> = useMemo(() => ({
    green: greenScene, orange: orangeScene, purple: purpleScene, teal: tealScene,
  }), [greenScene, orangeScene, purpleScene, tealScene]);

  // Start state of the gesture in flight, in a ref so the drag callbacks read
  // the current value rather than the render they were created in.
  const dragRef = useRef<DragState | null>(null);

  // The preview of the gesture in flight; the commit recomputes from the release point instead.
  const [live, setLive] = useState<Record<PanelId, Rect> | null>(null);
  const [activePanel, setActivePanel] = useState<PanelId | null>(null);
  const [originFixed, setOriginFixed] = useState<{ x: number; y: number } | null>(null);
  const [activeAnchor, setActiveAnchor] = useState<ResizeAnchor | null>(null);
  // The corner the last committed resize pinned. Outlives the gesture so the ledger still reads that
  // corner after release; a canceled or unmoved press leaves it alone.
  const [ledgerAnchor, setLedgerAnchor] = useState<ResizeAnchor>({ x: 'min', y: 'min' });

  const COLORS: Record<PanelId, string> = {
    green: INITIAL_GREEN.color,
    orange: INITIAL_ORANGE.color,
    purple: INITIAL_PURPLE.color,
    teal: INITIAL_TEAL.color,
  };
  const ghostColorFor = (panel: PanelId): string =>
    activePanel ? COLORS[activePanel] : COLORS[panel];

  /** Canvas-local coords of a press, or null if it landed outside the canvas. */
  const pressCoords = (
    e: React.PointerEvent,
    wrapper: Element,
  ): { x: number; y: number } | null => {
    const canvas = wrapper.querySelector('canvas');
    if (!canvas) return null;
    const at = clientToCanvas(canvas, e.clientX, e.clientY);
    if (!at) return null;
    const [x, y] = at;
    const { width, height } = contentBoxOf(canvas);
    if (x < 0 || y < 0 || x > width || y > height) return null;
    return { x, y };
  };

  const handleMove = useCallback((pt: HandleDragPoint) => {
    const drag = dragRef.current;
    if (drag) setLive(posesAt(drag, pt));
  }, []);

  const clearDrag = useCallback(() => {
    dragRef.current = null;
    setActivePanel(null);
    setOriginFixed(null);
    setActiveAnchor(null);
    setLive(null);
  }, []);

  const handleEnd = useCallback(({ moved, point }: HandleDragEnd) => {
    const drag = dragRef.current;
    if (moved && drag) {
      if (drag.anchor) setLedgerAnchor(drag.anchor);
      const finalPoses = posesAt(drag, point);
      for (const panel of PANEL_IDS) {
        const scene = scenes[panel];
        scene.batch('Resize', () => {
          scene.setPose(asNodeId('a'), finalPoses[panel]);
        });
      }
    }
    clearDrag();
  }, [clearDrag, scenes]);

  /** The press being handled, applied only once the hook opens its session: a press it
   *  refuses (a secondary button, a second finger) has no session to clear what it shows. */
  const begin = useRef<(() => void) | null>(null);
  const handleDrag = useHandleDrag<HTMLDivElement>({
    // Coords are canvas-local; the wrapper also holds the caption and ghosts.
    getRect: (wrapper) => wrapper.querySelector('canvas') ?? wrapper,
    onMove: handleMove,
    onEnd: handleEnd,
    onCancel: clearDrag,
    onStart: () => begin.current?.(),
  });

  const handlePointerDown = useCallback((panel: PanelId, e: React.PointerEvent<HTMLDivElement>) => {
    const wrapper = e.currentTarget;
    const pt = pressCoords(e, wrapper);
    if (!pt) return;
    // Hit-test handles against the GREEN canonical pose: the drag is broadcast to all four scenes
    // whichever one started it.
    const ref = greenScene.get(asNodeId('a'));
    if (!ref) return;
    const refPose = ref.pose as Rect;
    const cx = refPose.x + refPose.width / 2;
    const cy = refPose.y + refPose.height / 2;
    // Rotate the click into local frame for handle hit-testing.
    const local = rotatePoint(pt.x, pt.y, cx, cy, -refPose.rotation);
    e.stopPropagation();
    e.preventDefault();

    const hitAnchor = hitCornerAnchor(refPose, local);

    const own = (scene: typeof greenScene): Rect => scene.get(asNodeId('a'))!.pose as Rect;
    const ownPoses: Record<PanelId, Rect> = {
      green: refPose, orange: own(orangeScene), purple: own(purpleScene), teal: own(tealScene),
    };
    // A resize starts every panel from green's committed rect, so each one compares the four
    // descriptors on the same rectangle rather than compounding its own earlier error. A body drag
    // changes no size, so it moves each panel from where it is and keeps the last comparison visible.
    const startPoses = { ...ownPoses };
    if (hitAnchor) {
      for (const panel of PANEL_IDS) startPoses[panel] = { ...refPose, color: ownPoses[panel].color };
    }

    if (!hitAnchor) {
      // Body-translate only from green (canonical) panel.
      if (panel !== 'green') return;
      if (!rotatedRectContainsPoint(refPose, pt.x, pt.y)) return;
    }

    // Written from the session's `onStart`, after it opens: a session still live
    // from a release this page never saw is cancelled first, and its `onCancel`
    // runs `clearDrag` — which would wipe the gesture we are starting.
    begin.current = () => {
      dragRef.current = { anchor: hitAnchor, startPt: pt, startPoses };
      setActivePanel(panel);
      if (hitAnchor) setActiveAnchor(hitAnchor);
      if (hitAnchor) setOriginFixed(fixedCornerWorld(refPose, hitAnchor));
      setLive(startPoses);
    };
    handleDrag.onPointerDown(e);
    begin.current = null;
  }, [greenScene, orangeScene, purpleScene, tealScene, handleDrag]);

  const livePose = (panel: PanelId): Rect | null => live?.[panel] ?? null;
  const displayedPose = (panel: PanelId): Rect => live?.[panel]
    ?? (scenes[panel].get(asNodeId('a'))!.pose as Rect);

  return (
    <div className="rrmd-grid">
      <Panel
        title="Full math (drag me)"
        showHandles
        scene={greenScene}
        livePose={livePose('green')}
        ghostColor={ghostColorFor('green')}
        fixedOrigin={originFixed}
        anchor={activeAnchor}
        ledgerAnchor={activeAnchor ?? ledgerAnchor}
        onPointerDown={(e) => handlePointerDown('green', e)}
      />
      <Panel
        title="No projection — world-frame delta"
        showHandles={false}
        scene={orangeScene}
        livePose={livePose('orange')}
        ghostColor={ghostColorFor('orange')}
        fixedOrigin={originFixed}
        anchor={activeAnchor}
        ledgerAnchor={activeAnchor ?? ledgerAnchor}
      />
      <Panel
        title="No correction — anchor drifts"
        showHandles={false}
        scene={purpleScene}
        livePose={livePose('purple')}
        ghostColor={ghostColorFor('purple')}
        fixedOrigin={originFixed}
        anchor={activeAnchor}
        ledgerAnchor={activeAnchor ?? ledgerAnchor}
      />
      <Panel
        title="Coupled rotation — pivot follows size"
        showHandles={false}
        scene={tealScene}
        livePose={livePose('teal')}
        ghostColor={ghostColorFor('teal')}
        fixedOrigin={originFixed}
        anchor={activeAnchor}
        ledgerAnchor={activeAnchor ?? ledgerAnchor}
      />
      <StackedOverlayPanel
        poses={{
          green: displayedPose('green'),
          orange: displayedPose('orange'),
          purple: displayedPose('purple'),
          teal: displayedPose('teal'),
        }}
      />
      <MedianPanel
        orange={displayedPose('orange')}
        purple={displayedPose('purple')}
        teal={displayedPose('teal')}
      />
    </div>
  );
}

export default RotatedResizeMathDemo;
