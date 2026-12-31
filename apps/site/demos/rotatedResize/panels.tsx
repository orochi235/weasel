import { SceneCanvas, cornerResizeHandles, rotatePoint, type useScene } from '@weasel-js/core';
import type { ResizeAnchor } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/core/renderer';
import { createGridLayer } from '@weasel-js/guides';
import num from '@weasel-js/theme/numeric.module.css';
import { fixedCornerWorld, H, HANDLE, INITIAL_GREEN, medianPose, type Rect, W } from './math';
import { RAD_TO_DEG } from '@weasel-js/geom';
import type { SVGProps } from 'react';
import { fixedText } from '../fixedText';

// The geometry is unrotated: the canvas turns what `drawOne` returns by `pose.rotation`.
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

/** Every panel's ghost is in the dragged panel's color, so it stands apart from the rect it left. */
const GHOST_COLOR = INITIAL_GREEN.color;

function GhostRect({ pose }: { pose: Rect }) {
  return (
    <svg width={W} height={H} className="rrmd-ghost">
      <PoseRect pose={pose} fill={GHOST_COLOR} fillOpacity={0.18} stroke={GHOST_COLOR} strokeWidth={1.5} strokeDasharray="4 3" />
    </svg>
  );
}

/** Where the fixed corner started, as a ring, and where it is now, as a dot. */
function FixedCornerMarkers({ origin, current }: Record<'origin' | 'current', { x: number; y: number }>) {
  return (
    <svg width={W} height={H} className="rrmd-ghost">
      <circle cx={origin.x} cy={origin.y} r={6} fill="none" stroke="white" strokeWidth={1.5} />
      <circle cx={current.x} cy={current.y} r={4} fill={GHOST_COLOR} stroke="white" strokeWidth={1} />
    </svg>
  );
}

// ─── Panels ───

interface PanelProps {
  title: string;
  scene: ReturnType<typeof useScene<Rect>>;
  committed: Rect;
  /** The pose a drag proposes, while one is running. */
  livePose: Rect | null;
  /** Where the corner a resize pins started, while one is running. */
  fixedOrigin: { x: number; y: number } | null;
  ledgerAnchor: ResizeAnchor;
  /** Makes this the panel to drag. */
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
}

export function Panel({ title, scene, committed, livePose, fixedOrigin, ledgerAnchor, onPointerDown }: PanelProps) {
  const shown = livePose ?? committed;
  return (
    <div
      // Stopped, so the canvas under it does not take the pointer too.
      onPointerDownCapture={onPointerDown && ((e) => { e.stopPropagation(); onPointerDown(e); })}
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
      {onPointerDown && <CornerHandleDots pose={committed} />}
      {livePose && <GhostRect pose={livePose} />}
      {fixedOrigin && <FixedCornerMarkers origin={fixedOrigin} current={fixedCornerWorld(shown, ledgerAnchor)} />}
      <LedgerCaption pose={shown} anchor={ledgerAnchor} title={title} />
    </div>
  );
}

function CornerHandleDots({ pose }: { pose: Rect }) {
  const cx = pose.x + pose.width / 2;
  const cy = pose.y + pose.height / 2;
  const corners = cornerResizeHandles(pose).map((h) => rotatePoint(h.cx, h.cy, cx, cy, pose.rotation));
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
