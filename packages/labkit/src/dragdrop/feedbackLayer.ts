import { chromeColorOf } from '@weasel-js/core';
import { clientToCanvas } from '@weasel-js/routing';
import type { RefObject } from 'react';
import { type CanvasLayerDescriptor, markLabkitLayer } from '../canvas/useLayerScheduler';
import type { DragState } from './DragDropRuntime';

/** `layers` with a ring at the pointer while a palette drag has `onDragOver` feedback: green where a
 *  drop would land, red where it would be refused. `host` is the canvas's container. */
export function withDragFeedback(
  layers: CanvasLayerDescriptor[],
  drag: DragState | null,
  host: RefObject<HTMLElement | null>,
): CanvasLayerDescriptor[] {
  if (!drag?.feedback) return layers;
  const fb = drag.feedback;
  const screen = drag.screenPos;
  return [
    ...layers,
    markLabkitLayer({
      id: feedbackIdFor(layers),
      visible: true,
      render: (ctx) => {
        const el = host.current;
        if (!el) return;
        const at = clientToCanvas(el, screen.x, screen.y);
        if (!at) return;
        ctx.save();
        ctx.strokeStyle = fb.ok
          ? chromeColorOf(el, '--wzl-success', '#3a7')
          : chromeColorOf(el, '--wzl-danger', '#c44');
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(at[0], at[1], 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      },
    }),
  ];
}

/** A layer id none of `layers` holds, so the ring never shares a canvas with an instrument's own layer. */
function feedbackIdFor(layers: readonly CanvasLayerDescriptor[]): string {
  let id = '__lk_drag_feedback';
  while (layers.some((l) => l.id === id)) id = `_${id}`;
  return id;
}
