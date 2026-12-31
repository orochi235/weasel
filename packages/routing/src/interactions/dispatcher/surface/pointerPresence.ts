import { isElement, pressedElementOf } from '@weasel-js/gestures';
import { canHitTest, deepElementAt } from '../../elementAt';
import { hitOver, surfaceChanges } from '../dispatchCore';
import { inBox, pointerHit, retargetedPointer } from './pointerHit';
import { acceptsSurfaceInput } from './surfaceReplay';
import { listenerSet } from '../channels/listeners';

type Point = Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY'>;
type Modifiers = Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>;
export type PointerReach = Point & Modifiers;

interface Sample {
  point: Point;
  target: Element | null;
  captured: boolean;
  recheck: boolean;
}

const NO_MODIFIERS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

export function pointerPresence(canvas: HTMLElement) {
  const points = new Map<number, Sample>();
  const document = canvas.ownerDocument;
  const win = document.defaultView;
  let mods: Modifiers = NO_MODIFIERS;
  let notify: (() => void) | undefined;
  const down = new Set<string>();
  const listeners = listenerSet((event) => acceptsSurfaceInput(canvas, event));
  const publish = (): void => { notify?.(); };
  const record = (event: PointerEvent): void => {
    const { pointerId, clientX, clientY, altKey, ctrlKey, metaKey, shiftKey } = event;
    mods = { altKey, ctrlKey, metaKey, shiftKey };
    points.delete(pointerId);
    if (event.type !== 'pointercancel' && (event.type !== 'pointerup' || event.pointerType !== 'touch')) {
      const captured = retargetedPointer(event);
      const hitNow = !captured || down.size > 0 || event.type === 'pointerup';
      const target = hitNow ? pointerHit(event) : pressedElementOf(event);
      const point = { pointerId, clientX, clientY };
      if (isElement(target) && (hitOver(canvas, target, true) || (captured && inBox(canvas, point)))) {
        points.set(pointerId, { point, target, captured, recheck: !hitNow });
      }
    }
    publish();
  };
  const leave = (event: PointerEvent): void => {
    if (points.delete(event.pointerId)) publish();
  };
  const key = (event: KeyboardEvent): void => {
    const { altKey, ctrlKey, metaKey, shiftKey } = event;
    mods = { altKey, ctrlKey, metaKey, shiftKey };
    if (event.type === 'keydown') {
      const first = down.size === 0;
      down.add(event.code || event.key);
      if (first) publish();
    } else down.delete(event.code || event.key);
  };
  const blur = (): void => {
    down.clear();
    points.clear();
    mods = NO_MODIFIERS;
    publish();
  };
  const offSurfaces = surfaceChanges.subscribe(document, () => {
    for (const sample of points.values()) sample.recheck = true;
    publish();
  });
  for (const type of ['pointerover', 'pointermove', 'pointerup', 'pointercancel']) listeners.on(document, type, record, true);
  listeners.on(canvas, 'pointerleave', leave);
  listeners.on(win, 'keydown', key, true);
  listeners.on(win, 'keyup', key, true);
  listeners.on(win, 'blur', blur);

  return {
    canvas,
    document,
    record,
    clear: blur,
    refresh: publish,
    follow(through: boolean, changed: (sample: PointerReach | undefined) => void): () => void {
      notify = () => {
        let latest: Point | undefined;
        const hitTest = canHitTest(document);
        for (const sample of points.values()) {
          const { point, captured } = sample;
          if (sample.recheck && hitTest && (!captured || down.size > 0)) {
            sample.target = deepElementAt(document, point.clientX, point.clientY);
            sample.recheck = false;
          }
          if (captured && !hitTest && !inBox(canvas, point)) continue;
          if (hitOver(canvas, sample.target, through)) latest = point;
        }
        changed(latest ? { ...latest, ...mods } : undefined);
      };
      publish();
      return () => { notify = undefined; };
    },
    dispose(): void {
      listeners.removeAll();
      offSurfaces();
    },
  };
}

export type PointerPresence = ReturnType<typeof pointerPresence>;
