import { defineInstrument, f } from '@weasel-js/labkit';
import { type ReactNode, type RefObject, useLayoutEffect } from 'react';

// What the loupe stories magnify. Stories only.

const RAMP = ['#e5484d', '#f5a524', '#46a758', '#0091ff', '#8e4ec6'];

/** A 1px grid, a run of single-pixel rules, a ramp of swatches, and eleven-pixel type: illegible at 1:1. */
export function drawDetail(ctx: CanvasRenderingContext2D, zoom: number): void {
  ctx.fillStyle = '#f4f4f5';
  ctx.fillRect(0, 0, 800, 600);
  ctx.strokeStyle = '#c9ccd4';
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  for (let x = 0; x <= 800; x += 20) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 600);
  }
  for (let y = 0; y <= 600; y += 20) {
    ctx.moveTo(0, y);
    ctx.lineTo(800, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#1f2430';
  for (let i = 0; i < 40; i++) ctx.fillRect(80 + i * 2, 90, 1, 70);
  RAMP.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(80 + i * 36, 200, 30, 30);
  });
  ctx.fillStyle = '#1f2430';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('eleven pixel type, legible only under the lens', 80, 280);
}

/** An instrument drawing {@link drawDetail} on a `<CanvasStack>`, which declares itself to the lab's loupe. */
export function detailInstrument(name: string, render: () => ReactNode = () => null) {
  return defineInstrument({
    name,
    config: f.schema({}),
    initialState: () => ({}),
    render,
    canvas: {
      initialView: { zoom: 1, pan: { x: 24, y: 24 } },
      layers: [{ id: 'detail', draw: (ctx, { zoom }) => drawDetail(ctx, zoom) }],
    },
    layers: { ids: [{ id: 'detail', label: 'Detail' }] },
  });
}

/** A plain 2D canvas showing {@link drawDetail} at the device's density, sized by its stylesheet. */
export function DetailCanvas({
  canvasRef,
  className = 'lk-story-loupe-canvas',
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  className?: string;
}) {
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawDetail(ctx, 1);
  }, [canvasRef]);
  return <canvas ref={canvasRef} className={className} />;
}
