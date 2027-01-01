/** The wheel channel. */
import { landedNestedIn, takeEvent, type DispatchCore } from '../dispatchCore';
import type { RecordInputPoint } from './lastInputPoint';
import type { InputEvent } from '../routes/matcher';
import { WHEEL_LINE_PX, wheelPixels } from '@weasel-js/ui-input';
import { underPointer } from '../surface/underPointer';

/** How far a page-mode wheel's page goes: the canvas, or twenty lines without one. Every rate downstream is per pixel. */
const pageOf = (canvas: HTMLElement | null): { x: number; y: number } => ({
  x: canvas?.clientWidth || WHEEL_LINE_PX * 20,
  y: canvas?.clientHeight || WHEEL_LINE_PX * 20,
});

/**
 * The wheel listeners for the capture and bubble phases. A wheel that landed on
 * this surface is handled while capturing, ahead of the element's other wheel
 * listeners; one that landed in a surface nested inside waits for the bubble,
 * after that surface has had it and left it, unless `first` says it is this
 * surface's to take first, while capturing.
 */
export function wheelInput(core: DispatchCore, copiesPinch: (e: WheelEvent) => boolean, first: () => boolean, record: RecordInputPoint): {
  capture: (e: WheelEvent) => void;
  bubble: (e: WheelEvent) => void;
} {
  const { routeAt, toWorld, target, dispatch } = core;

  const onWheel = (e: WheelEvent, nested: boolean) => {
    if (e.defaultPrevented) return;
    // Safari can report one trackpad pinch as both a gesture stream and
    // ctrl+wheel. While a claimed gesture is live it is the only driver.
    if (copiesPinch(e)) {
      takeEvent(e);
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    core.activate(e);
    routeAt(null, e.clientX, e.clientY);
    core.routeToHeld();
    const route = core.saveRoute();
    if (!nested) record(e.clientX, e.clientY, route);
    // View-local, not client: an anchored wheel zoom would otherwise drift
    // by the view's offset from the viewport's top-left.
    const local = core.toViewLocal(e.clientX, e.clientY);
    const hitPoint = toWorld(e.clientX, e.clientY);
    if (!local || !hitPoint) return;
    const px = wheelPixels(e, pageOf(core.canvas));
    const ev: InputEvent = {
      kind: 'wheel',
      deltaX: px.x,
      deltaY: px.y,
      deltaMode: e.deltaMode,
      clientX: local.x,
      clientY: local.y,
      screen: { x: e.clientX, y: e.clientY },
      x: hitPoint.x,
      y: hitPoint.y,
      ...underPointer(target(), e, hitPoint),
    };
    const result = dispatch(ev);
    // A claimed wheel neither scrolls the page nor reaches the canvas's other listeners
    // (a host's camera would zoom under a loupe); capture phase lets this run first.
    if (result === 'handled') {
      if (nested) record(e.clientX, e.clientY, route);
      core.activateHandled(e);
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };

  // The wheels the capture phase left for the bubble: what hears one between the two may change both answers.
  const left = new WeakSet<Event>();
  return {
    capture: (e) => {
      const nested = landedNestedIn(core.canvas, e);
      if (nested && !first()) left.add(e);
      else onWheel(e, nested);
    },
    bubble: (e) => { if (left.has(e)) onWheel(e, true); },
  };
}
