import { createContext, type RefObject, useContext, useEffect } from 'react';

/** A trial's mounted cameras, for wheel events that land outside their elements. */
export interface CameraWheels {
  /** Mounts the camera dispatching on `host`, whose element is read as each event arrives. Returns its unmount. */
  add: (host: RefObject<HTMLElement | null>) => () => void;
  /**
   * Hands `e`, a wheel over something drawn in place of `target`, to the camera it would have reached over `target`
   * itself: one inside `target` under the pointer, else the innermost whose element is or contains `target`. With
   * neither, no camera hears it. The camera that takes it cancels `e`.
   */
  forward: (e: WheelEvent, target: Element) => void;
}

/**
 * The trial's cameras, for input that lands outside them. An annotation target's
 * input box is portalled into the surface container, so a wheel over a mark
 * never bubbles through the stage or canvas stack it sits on; the box hands
 * the event here instead.
 */
export const CameraWheelContext = createContext<CameraWheels | null>(null);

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

/** The host that is or contains `el`, the innermost where they nest. */
function innermostAround(el: Element, hosts: readonly HTMLElement[]): HTMLElement | undefined {
  return hosts
    .filter((host) => host.contains(el))
    .reduce<HTMLElement | undefined>(
      (best, host) => (!best || best.contains(host) ? host : best),
      undefined,
    );
}

/** The host inside `target` the point is over: the topmost by hit testing, else by its box alone, since hit testing
 *  skips one with `pointer-events: none`. */
function hostUnder(
  e: WheelEvent,
  target: Element,
  hosts: readonly HTMLElement[],
): HTMLElement | undefined {
  const inside = hosts.filter((host) => host !== target && target.contains(host));
  if (inside.length === 0) return undefined;
  const doc = target.ownerDocument;
  if (typeof doc.elementsFromPoint === 'function') {
    for (const el of doc.elementsFromPoint(e.clientX, e.clientY)) {
      const host = innermostAround(el, inside);
      if (host) return host;
    }
  }
  const boxed = inside.filter((host) => {
    const r = host.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
  });
  // Document order: a nested host follows the one around it, and a later sibling paints on top.
  return boxed.reduce<HTMLElement | undefined>(
    (top, host) =>
      !top || top.compareDocumentPosition(host) & Node.DOCUMENT_POSITION_FOLLOWING ? host : top,
    undefined,
  );
}

/** An empty set of cameras, for one trial. */
export function createCameraWheels(): CameraWheels {
  const cameras = new Set<RefObject<HTMLElement | null>>();
  return {
    add: (host) => {
      cameras.add(host);
      return () => {
        cameras.delete(host);
      };
    },
    forward: (e, target) => {
      const hosts = [...cameras].flatMap((host) => host.current ?? []);
      const host = hostUnder(e, target, hosts) ?? innermostAround(target, hosts);
      // The dispatcher cancels the copy it takes; the page acts on the original.
      if (host?.dispatchEvent(copyForCamera(e)) === false) e.preventDefault();
    },
  };
}

/** Mounts the camera dispatching on `hostRef` among the trial's, to take a wheel over what covers it. */
export function useCameraWheel(hostRef: RefObject<HTMLElement | null>): void {
  const cameras = useContext(CameraWheelContext);
  useEffect(() => cameras?.add(hostRef), [cameras, hostRef]);
}
