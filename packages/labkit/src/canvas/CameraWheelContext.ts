import type { ActionsRegistry } from '@weasel-js/core';
import { createContext, type RefObject, useContext, useEffect } from 'react';

/** Where a trial's camera takes a wheel event from outside its own element. */
export type CameraWheelSlot = { current: ((e: WheelEvent) => void) | null };

/**
 * The trial's camera, for input that lands outside it. An annotation target's
 * input box is portalled into the surface container, so a wheel over a mark
 * never bubbles through the stage or canvas stack it sits on; the box hands
 * the event here instead.
 */
export const CameraWheelContext = createContext<CameraWheelSlot | null>(null);

type Forward = (e: WheelEvent) => void;

/** The cameras mounted on each slot, the one that claimed it last at the end: whoever takes it over when its holder
 *  unmounts. */
const mountedOn = new WeakMap<CameraWheelSlot, Forward[]>();

function camerasOn(slot: CameraWheelSlot): Forward[] {
  let list = mountedOn.get(slot);
  if (!list) {
    list = [];
    mountedOn.set(slot, list);
  }
  return list;
}

/** `e` again, for the camera's element alone: a copy that bubbled would reach the element's ancestors a second time
 *  once the original bubbles up from where it landed. */
function copyForCamera(e: WheelEvent): WheelEvent {
  const { deltaX, deltaY, deltaZ, deltaMode, clientX, clientY, screenX, screenY, button, buttons } =
    e;
  const { ctrlKey, shiftKey, altKey, metaKey } = e;
  return new WheelEvent('wheel', {
    deltaX,
    deltaY,
    deltaZ,
    deltaMode,
    clientX,
    clientY,
    screenX,
    screenY,
    button,
    buttons,
    ctrlKey,
    shiftKey,
    altKey,
    metaKey,
    bubbles: false,
    cancelable: true,
  });
}

/** Claims the trial's wheel slot for the camera dispatching on `hostRef` whenever its scope, `registry`, is the
 *  active one. While any camera is mounted the slot holds one: when its holder unmounts, the camera that claimed it
 *  before takes it back, or failing that one mounted beside it. */
export function useCameraWheelSlot(
  hostRef: RefObject<HTMLElement | null>,
  registry: ActionsRegistry,
): void {
  const wheelSlotRef = useContext(CameraWheelContext);
  useEffect(() => {
    if (!wheelSlotRef) return;
    const forward: Forward = (e) => {
      // The dispatcher cancels the copy it takes; the page acts on the original.
      const taken = hostRef.current?.dispatchEvent(copyForCamera(e)) === false;
      if (taken) e.preventDefault();
    };
    const cameras = camerasOn(wheelSlotRef);
    cameras.unshift(forward);
    const claim = (): void => {
      if (!registry.isActive()) return;
      cameras.splice(cameras.indexOf(forward), 1);
      cameras.push(forward);
      wheelSlotRef.current = forward;
    };
    claim();
    const off = registry.subscribe(claim);
    return () => {
      off();
      cameras.splice(cameras.indexOf(forward), 1);
      if (wheelSlotRef.current === forward) wheelSlotRef.current = cameras.at(-1) ?? null;
    };
  }, [wheelSlotRef, hostRef, registry]);
}
