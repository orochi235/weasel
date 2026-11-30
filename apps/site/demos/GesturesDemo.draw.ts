/** The gestures demo's canvas: its geometry, its modes, and the overlay each mode draws. */

export const W = 520;
export const H = 360;

/** The rect the local-space `useHandleDrag` mode drags inside. */
export const HANDLE_RECT = { x: 180, y: 120, width: 160, height: 110 } as const;
/** Movement thresholds (px) for the threshold-gated modes. */
export const TH = 18;        // startThresholdDrag dead-zone
export const CLICK_TH = 8;   // useDragGesture click-vs-drag dead-zone

export type ModeId = 'drag' | 'rect' | 'radial' | 'threshold' | 'handle' | 'drop' | 'click';

type Pt = { x: number; y: number };

/** What each mode's gesture in flight draws, or `null` for none. */
export interface Overlays {
  drag: { trace: Pt[]; start: Pt } | null;
  rect: { x: number; y: number; width: number; height: number } | null;
  radial: { cx: number; cy: number; radius: number; rotation: number } | null;
  threshold: { x: number; y: number; cur: Pt; engaged: boolean } | null;
  click: { sx: number; sy: number; cx: number; cy: number; active: boolean; result: string | null } | null;
  handle: Pt | null;
}

export const NO_OVERLAYS: Overlays = { drag: null, rect: null, radial: null, threshold: null, click: null, handle: null };

export function drawGestures(ctx: CanvasRenderingContext2D, mode: ModeId, overlays: Overlays): void {
  const { x: HX, y: HY, width: HW, height: HH } = HANDLE_RECT;
  ctx.clearRect(0, 0, W, H);
  ctx.lineWidth = 2;
  const dot = (x: number, y: number, color: string, r = 4) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  switch (mode) {
    case 'drag': {
      const o = overlays.drag;
      if (!o) break;
      ctx.strokeStyle = '#7fb069';
      ctx.beginPath();
      o.trace.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      dot(o.start.x, o.start.y, '#4f6f43', 5);
      const cur = o.trace[o.trace.length - 1];
      if (cur) dot(cur.x, cur.y, '#7fb069');
      break;
    }
    case 'rect': {
      const b = overlays.rect;
      if (!b) break;
      ctx.fillStyle = 'rgba(111,159,217,0.14)';
      ctx.fillRect(b.x, b.y, b.width, b.height);
      ctx.strokeStyle = '#6f9fd9';
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(b.x, b.y, b.width, b.height);
      ctx.setLineDash([]);
      break;
    }
    case 'radial': {
      const o = overlays.radial;
      if (!o) break;
      const ex = o.cx + Math.cos(o.rotation) * o.radius;
      const ey = o.cy + Math.sin(o.rotation) * o.radius;
      ctx.strokeStyle = '#d98f6f';
      ctx.beginPath();
      ctx.moveTo(o.cx, o.cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(o.cx, o.cy, Math.min(o.radius, 44), 0, o.rotation, o.rotation < 0);
      ctx.stroke();
      dot(o.cx, o.cy, '#b5654a', 5);
      dot(ex, ey, '#d98f6f');
      break;
    }
    case 'threshold': {
      const o = overlays.threshold;
      if (!o) break;
      const color = o.engaged ? '#7fb069' : '#caa15a';
      ctx.strokeStyle = color;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(o.x, o.y, TH, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (o.engaged) {
        ctx.beginPath();
        ctx.moveTo(o.x, o.y);
        ctx.lineTo(o.cur.x, o.cur.y);
        ctx.stroke();
        dot(o.cur.x, o.cur.y, color);
      }
      dot(o.x, o.y, '#7a6a3a', 5);
      break;
    }
    case 'click': {
      const o = overlays.click;
      if (!o) break;
      const color = o.result === 'CLICK' ? '#6f9fd9' : o.active ? '#7fb069' : '#caa15a';
      ctx.strokeStyle = color;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(o.sx, o.sy, CLICK_TH, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(o.sx, o.sy);
      ctx.lineTo(o.cx, o.cy);
      ctx.stroke();
      dot(o.sx, o.sy, color, 5);
      dot(o.cx, o.cy, color);
      if (o.result) {
        ctx.fillStyle = color;
        ctx.font = '13px ui-monospace, Menlo, monospace';
        ctx.fillText(o.result, o.cx + 8, o.cy - 8);
      }
      break;
    }
    case 'handle': {
      ctx.fillStyle = 'rgba(176,127,208,0.12)';
      ctx.fillRect(HX, HY, HW, HH);
      ctx.strokeStyle = '#b07fd0';
      ctx.strokeRect(HX, HY, HW, HH);
      const l = overlays.handle;
      if (l) {
        const px = HX + l.x;
        const py = HY + l.y;
        ctx.strokeStyle = '#d0a7e8';
        ctx.beginPath();
        ctx.moveTo(px - 8, py);
        ctx.lineTo(px + 8, py);
        ctx.moveTo(px, py - 8);
        ctx.lineTo(px, py + 8);
        ctx.stroke();
      }
      break;
    }
    // 'drop' is rendered with DOM elements, not the canvas.
  }
}
