import { SceneCanvas, asNodeId, cornerResizeHandles, rotatePoint, type useScene } from '@weasel-js/core';
import type { ResizeAnchor } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/core/renderer';
import { createGridLayer } from '@weasel-js/guides';
import num from '@weasel-js/theme/numeric.module.css';
import { fixedCornerWorld, H, HANDLE, INITIAL_GREEN, medianPose, type Rect, W } from './math';
import { RAD_TO_DEG } from '@weasel-js/geom';
import type { SVGProps } from 'react';
import { fixedText } from '../fixedText';

// drawOne returns unrotated geometry; SceneCanvas wraps the output in a
// rotation transform when `pose.rotation` is set (see
// `wrapWithPoseRotation` in `packages/core/src/canvas/shapeTrait/poseRotation.ts`).
function drawRect(_node: unknown, p: Rect): DrawCommand[] {
  return [{
    kind: 'path',
    path: { kind: 'rect', x: p.x, y: p.y, width: p.width, height: p.height },
    fill: { paint: { color: p.color } },
  }];
}

const GRID = {
  layer: createGridLayer({
    spacing: 20,
    bounds: () => ({ x: 0, y: 0, width: W, height: H }),
    accentEvery: 5,
  }),
};

function LedgerCaption({
  pose, anchor, title,
}: {
  pose: Rect;
  anchor: ResizeAnchor;
  title: string;
}) {
  const w = fixedCornerWorld(pose, anchor);
  return (
    <div className={`rrmd-caption ${num.numeric}`}>
      <div className="rrmd-caption-title">{title}</div>
      <div className="rrmd-caption-body">fixed corner: ({fixedText(w.x, 1)}, {fixedText(w.y, 1)})</div>
    </div>
  );
}

function OverlayLabel({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className={`rrmd-caption ${num.numeric}`}>
      <div className="rrmd-caption-title">{title}</div>
      {subtitle && <div className="rrmd-caption-body">{subtitle}</div>}
    </div>
  );
}

/**
 * `pose` as an SVG rect turned about its center. A drag past the fixed corner gives a negative extent, which SVG
 * refuses to draw, so the rect spans it the other way, over the same ground.
 */
function PoseRect({ pose, ...paint }: { pose: Rect } & Omit<SVGProps<SVGRectElement>, 'x' | 'y' | 'width' | 'height' | 'transform'>) {
  const cx = pose.x + pose.width / 2;
  const cy = pose.y + pose.height / 2;
  const width = Math.abs(pose.width), height = Math.abs(pose.height);
  return (
    <rect
      {...paint}
      x={cx - width / 2}
      y={cy - height / 2}
      width={width}
      height={height}
      transform={`rotate(${pose.rotation * RAD_TO_DEG} ${cx} ${cy})`}
    />
  );
}

function GhostRect({ pose, color }: { pose: Rect; color: string }) {
  return (
    <svg width={W} height={H} className="rrmd-ghost">
      <PoseRect pose={pose} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={1.5} strokeDasharray="4 3" />
    </svg>
  );
}

function FixedCornerMarkers({
  origin, current, color,
}: {
  origin: { x: number; y: number } | null;
  current: { x: number; y: number } | null;
  color: string;
}) {
  if (!origin && !current) return null;
  return (
    <svg width={W} height={H} className="rrmd-ghost">
      {origin && <circle cx={origin.x} cy={origin.y} r={6} fill="none" stroke="white" strokeWidth={1.5} />}
      {current && <circle cx={current.x} cy={current.y} r={4} fill={color} stroke="white" strokeWidth={1} />}
    </svg>
  );
}

// ─── Panels ───

interface PanelProps {
  scene: ReturnType<typeof useScene<Rect>>;
  livePose: Rect | null;
  ghostColor: string;
  fixedOrigin: { x: number; y: number } | null;
  anchor: ResizeAnchor | null;
  ledgerAnchor: ResizeAnchor;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  title: string;
  showHandles: boolean;
}

export function Panel({
  scene, livePose, ghostColor, fixedOrigin, anchor, ledgerAnchor, onPointerDown, title, showHandles,
}: PanelProps) {
  const node = scene.get(asNodeId('a'));
  const committed = node?.pose as Rect | undefined;
  // In-flight pose: while a drag is active this panel's projected proposed
  // pose. When idle, the scene's committed pose.
  const displayed = livePose ?? committed;
  return (
    <div
      onPointerDownCapture={onPointerDown}
      className={onPointerDown ? 'rrmd-panel rrmd-panel--drag' : 'rrmd-panel'}
    >
      <SceneCanvas
        width={W}
        height={H}
        className="ckd-canvas"
        scene={scene}
        layers={{
          grid: GRID,
          scene: { drawOne: drawRect },
          selectionOverlay: null,
        }}
      />
      {/* Corner-handle dots for the green panel — purely cosmetic; the
          parent wrapper hit-tests against `cornerResizeHandles(refPose)`
          rotated into local frame. */}
      {showHandles && committed && <CornerHandleDots pose={committed} />}
      {livePose && <GhostRect pose={livePose} color={ghostColor} />}
      <FixedCornerMarkers
        origin={fixedOrigin}
        current={anchor && displayed ? fixedCornerWorld(displayed, anchor) : null}
        color={ghostColor}
      />
      {displayed && (
        <LedgerCaption pose={displayed} anchor={ledgerAnchor} title={title} />
      )}
    </div>
  );
}

function CornerHandleDots({ pose }: { pose: Rect }) {
  const cx = pose.x + pose.width / 2;
  const cy = pose.y + pose.height / 2;
  const corners = cornerResizeHandles(pose).map((h) => {
    const w = rotatePoint(h.cx, h.cy, cx, cy, pose.rotation);
    return { ...w, anchor: h.anchor };
  });
  return (
    <svg width={W} height={H} className="rrmd-ghost">
      {corners.map((c, i) => (
        <rect
          key={i}
          x={c.x - HANDLE / 2}
          y={c.y - HANDLE / 2}
          width={HANDLE}
          height={HANDLE}
          fill="white"
          stroke="#333"
          strokeWidth={1}
        />
      ))}
    </svg>
  );
}

export function StackedOverlayPanel({
  poses,
}: {
  poses: { green: Rect; orange: Rect; purple: Rect; teal: Rect };
}) {
  const order: Array<keyof typeof poses> = ['orange', 'purple', 'teal', 'green'];
  return (
    <div className="rrmd-panel">
      <svg width={W} height={H} className="ckd-canvas rrmd-overlay-svg">
        {order.map((k) => {
          const p = poses[k];
          const isGreen = k === 'green';
          return (
            <PoseRect
              key={k}
              pose={p}
              fill={p.color}
              fillOpacity={0.5}
              stroke={isGreen ? 'white' : 'none'}
              strokeWidth={isGreen ? 1.5 : 0}
              strokeDasharray={isGreen ? '4 3' : undefined}
            />
          );
        })}
      </svg>
      <OverlayLabel title="Live overlay" subtitle="all four stacked at 50% opacity" />
    </div>
  );
}

export function MedianPanel({
  orange, purple, teal,
}: {
  orange: Rect; purple: Rect; teal: Rect;
}) {
  const m = medianPose(orange, purple, teal);
  const greenColor = INITIAL_GREEN.color;
  return (
    <div className="rrmd-panel">
      <svg width={W} height={H} className="ckd-canvas rrmd-overlay-svg">
        <PoseRect pose={m} fill={greenColor} fillOpacity={0.5} stroke="white" strokeWidth={1.5} strokeDasharray="4 3" />
      </svg>
      <OverlayLabel title="Median(orange, purple, teal)" subtitle="recovers size and rotation, not position" />
    </div>
  );
}

// ─── Root demo ───
