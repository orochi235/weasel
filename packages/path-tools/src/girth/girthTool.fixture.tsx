/** A Girth tool mounted over a one-stroke scene, with helpers that drive its actions as the dispatcher does. */
import { renderHook } from '@testing-library/react';
import { boundsOfPath, polylineFromPoints, type Path } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import type { DrawCommand } from '@weasel-js/renderer';
import type { Action, ActionDeps, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import { createScene, defaultPaintBounds, type RectPose, type RenderLayer } from '@weasel-js/core';
import { useGirthTool, type UseGirthToolOptions } from './useGirthTool';

export type Data = { path?: Path; stroke?: Stroke };

export const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
export const LINE = polylineFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }]);

export const centerOf = (cmd: DrawCommand) => {
  const b = boundsOfPath((cmd as { path: Path }).path);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

export function setup(
  path: Path = LINE, stroke: Stroke = { paint: { color: '#000' }, width: 4 }, given?: RectPose, tool: UseGirthToolOptions = {},
  extra: Record<string, unknown> = {},
) {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const pose = given ?? (path === LINE ? { x: 0, y: 0, width: 100, height: 0 } : { x: 0, y: -45, width: 100, height: 45 });
  const line = scene.add({ kind: 'mark', layer: 'main', pose, data: { ...extra, path, stroke } });
  const { result } = renderHook(() => useGirthTool(tool));
  let view = VIEW;
  const deps = { scene, view: { get: () => view, set: (v: typeof VIEW) => { view = v; } } } as unknown as ActionDeps;
  const actionOf = (id: string): Action => (result.current.actions ?? []).find((x) => x.id === id)!;
  const ctx = (x: number, y: number, start = { x, y }, alt = false): InvocationCtx => ({
    world: { x, y }, screen: { x, y }, modifiers: { alt, ctrl: false, meta: false, shift: false }, deps,
    drag: { start, current: { x, y }, delta: { x: x - start.x, y: y - start.y } },
  });
  /** Press at the first point, move through the rest, and release at the last or at `release`, Alt as it was or as
   *  `releaseAlt` says. */
  const drag = (
    points: [number, number][],
    o: { reason?: 'commit' | 'cancel'; alt?: boolean; releaseAlt?: boolean; release?: [number, number]; peek?: (h: OngoingHandle) => void } = {},
  ) => {
    const invoker = actionOf('girth.drag').invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('girth.drag is not ongoing');
    const start = { x: points[0][0], y: points[0][1] };
    const handle = invoker.start(ctx(start.x, start.y, start, o.alt), undefined);
    for (const [x, y] of points.slice(1)) handle.onMove?.(ctx(x, y, start, o.alt));
    o.peek?.(handle);
    const [rx, ry] = o.release ?? points[points.length - 1];
    handle.onEnd?.({ ...ctx(rx, ry, start, o.releaseAlt ?? o.alt), deps: {} as ActionDeps }, o.reason ?? 'commit');
  };
  const run = (id: string, params: Record<string, unknown>) => {
    const invoker = actionOf(id).invoker;
    if (invoker?.timing !== 'immediate') throw new Error(`${id} is not immediate`);
    invoker.run(deps, params);
  };
  const altClick = (x: number, y: number) => run('girth.clear', { press: { x, y }, mods: { alt: true } });
  const hover = (x: number, y: number) => run('girth.hover', { world: { x, y } });
  const data = () => scene.get(line)!.data;
  const widths = () => data().stroke?.vertexWidths;
  const overlay = result.current.overlay as RenderLayer<unknown>;
  const marks = () => overlay.draw(undefined, view, { width: 400, height: 400, dpr: 1 }) as DrawCommand[];
  const bounds = () => defaultPaintBounds(scene.get(line)!, scene.get(line)!.pose, VIEW)!;
  /** A press and release at `at` with `params`, as a drag carrying the panel's session params starts. */
  const pressWith = (at: { x: number; y: number }, params: Record<string, unknown>) => {
    const invoker = actionOf('girth.drag').invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('girth.drag is not ongoing');
    invoker.start(ctx(at.x, at.y), { params }).onEnd?.({ ...ctx(at.x, at.y), deps: {} as ActionDeps }, 'cancel');
  };
  const zoom = (k: number) => { view = { ...view, scale: { x: view.scale.x * k, y: view.scale.y * k } }; };
  const setScale = (scale: { x: number; y: number }) => { view = { ...view, scale }; };
  return { scene, line, drag, pressWith, altClick, hover, run, data, widths, marks, bounds, zoom, setScale, tool: result };
}
