/**
 * The pointer as a dev HUD reads it: its client point, that point in the canvas's world, and
 * whether it is over the canvas, kept current as the pointer moves and as the view under it does.
 */
import { useEffect, useRef } from 'react';
import { useLatest, useVisibleRaf } from '@weasel-js/react';
import { clientToCanvasRect, contentBoxOf } from '@weasel-js/routing';
import type { View } from 'core/viewport/view';
import { clientToWorld } from 'core/viewport/clientToWorld';

/** Where the pointer is, for a HUD; `world` is null while there is no canvas or view to convert through. */
export interface HudPointer {
  client: { x: number; y: number };
  world: { x: number; y: number } | null;
  inCanvas: boolean;
}

/**
 * Call `onPoint` with where the pointer is: on every `document` pointermove, and on any frame
 * where the same client point converts somewhere else, since a camera can pan, zoom or
 * animate under a still pointer, or where `version` answers something new, since what lies under the
 * point can change while neither moves. The pointer counts as over the canvas inside its layout box,
 * the box the default conversion measures from.
 */
export function useHudPointer(
  canvasRef: React.RefObject<HTMLElement | null>,
  viewRef: React.RefObject<View>,
  toWorld: ((clientX: number, clientY: number) => [number, number]) | undefined,
  onPoint: (at: HudPointer) => void,
  version?: () => unknown,
): void {
  const toWorldRef = useLatest(toWorld);
  const onPointRef = useLatest(onPoint);
  const clientRef = useRef<{ x: number; y: number } | null>(null);
  const versionRef = useLatest(version);
  const lastRef = useRef<{ at: HudPointer; version: unknown } | null>(null);

  const update = (force: boolean): void => {
    const client = clientRef.current;
    if (!client) return;
    const at = pointerAt(canvasRef.current, viewRef.current, toWorldRef.current, client);
    const v = versionRef.current?.();
    const last = lastRef.current;
    if (!force && last && v === last.version && samePointer(last.at, at)) return;
    lastRef.current = { at, version: v };
    onPointRef.current(at);
  };
  const updateRef = useLatest(update);

  const loop = useVisibleRaf((_time, self) => {
    updateRef.current(false);
    self.request();
  });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      clientRef.current = { x: e.clientX, y: e.clientY };
      updateRef.current(true);
    };
    document.addEventListener('pointermove', onMove);
    loop.request();
    return () => {
      document.removeEventListener('pointermove', onMove);
      loop.cancel();
    };
  }, [loop, updateRef]);
}

function pointerAt(
  canvas: HTMLElement | null,
  view: View | null | undefined,
  toWorld: ((clientX: number, clientY: number) => [number, number]) | undefined,
  client: { x: number; y: number },
): HudPointer {
  if (!canvas || !view) return { client, world: null, inCanvas: false };
  const box = contentBoxOf(canvas);
  const [lx, ly] = clientToCanvasRect(box, client.x, client.y);
  const inCanvas = lx >= 0 && lx <= box.width && ly >= 0 && ly <= box.height;
  const [x, y] = toWorld?.(client.x, client.y) ?? clientToWorld(client.x, client.y, box, view);
  return { client, world: { x, y }, inCanvas };
}

function samePointer(a: HudPointer, b: HudPointer): boolean {
  return a.inCanvas === b.inCanvas && a.client.x === b.client.x && a.client.y === b.client.y
    && a.world?.x === b.world?.x && a.world?.y === b.world?.y;
}
