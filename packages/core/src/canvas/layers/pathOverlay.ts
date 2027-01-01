/**
 * Paths that are no node, drawn over the scene: a region a tool would take,
 * the result an operation would make before it is applied.
 */
import { boundsOfPath, type Path } from '@weasel-js/geom';
import type { CommandPaint } from '@weasel-js/paint';
import { commandFill, commandStroke, type DrawCommand } from '@weasel-js/renderer';
import type { OverlayRole } from '@weasel-js/routing';
import { createEmitter, getOwn } from '@weasel-js/registry';
import type { RenderLayer } from 'core/layers/render';
import { CHROME_COLORS, chromeColorFrom, type ChromeColorRole } from 'core/selection/chromeColors';
import type { PathPaint } from '../nodeShapes/nodePaint';

/** One path to draw, in world coordinates, and what it is. */
export interface TransientPath {
  path: Path;
  /** Omitted reads as `'chrome'`. */
  role?: OverlayRole;
  /** Paint the path wears, drawn in place of the role's fill and under the
   *  role's outline: a result shown as it will look once made. */
  paint?: PathPaint;
}

/** How one role reads. The stroke is one screen pixel wide at any zoom. */
export interface PathOverlayStyle {
  fill?: CommandPaint;
  stroke?: CommandPaint;
}

const ROLES: Readonly<Record<string, { fill: ChromeColorRole; stroke: ChromeColorRole }>> = {
  chrome: { fill: CHROME_COLORS.gestureFill, stroke: CHROME_COLORS.gesture },
  picked: { fill: CHROME_COLORS.pickedFill, stroke: CHROME_COLORS.picked },
  remove: { fill: CHROME_COLORS.cutFill, stroke: CHROME_COLORS.cut },
};

/**
 * The kit's look for a role: `'chrome'` for a path shown for reference, `'picked'` for one a gesture
 * has taken, and `'remove'` for one it would delete. Any other reads as `'chrome'`. `source` is
 * what the layer's `draw` is handed, which says what colors the view's theme gives it.
 */
export function pathOverlayRoleStyle(role: string, source: unknown): Required<PathOverlayStyle> {
  const { fill, stroke } = getOwn(ROLES, role) ?? ROLES['chrome']!;
  return { fill: { color: chromeColorFrom(source, fill) }, stroke: { color: chromeColorFrom(source, stroke) } };
}

/** The paths an overlay holds, and the layer that draws them. */
export interface PathOverlay {
  get(): readonly TransientPath[];
  /** Replace every path. */
  set(paths: readonly TransientPath[]): void;
  clear(): void;
  /** A world-space layer drawing the paths in order, repainting on each change. */
  layer: RenderLayer<unknown>;
}

/** Options for {@link createPathOverlay}. */
export interface PathOverlayOptions {
  /** The layer's id; see `RenderLayer.id`. */
  id: string;
  label?: string;
  /** Styles per role, over the kit's ({@link pathOverlayRoleStyle}). A role
   *  with none in either paints as `'chrome'`. */
  roles?: Readonly<Record<string, PathOverlayStyle>>;
}

/** A store of transient paths and the layer that draws it; hand the layer to
 *  a tool's `overlay` or a canvas's `layers`. */
export function createPathOverlay({ id, label = 'Transient paths', roles }: PathOverlayOptions): PathOverlay {
  const changed = createEmitter();
  let current: readonly TransientPath[] = [];
  const set = (paths: readonly TransientPath[]): void => {
    if (paths.length === 0 && current.length === 0) return;
    current = paths;
    changed.emit();
  };
  return {
    get: () => current,
    set,
    clear: () => set([]),
    layer: {
      id,
      label,
      space: 'world',
      subscribe: changed.subscribe,
      draw: (data) =>
        current.flatMap(({ path, role = 'chrome', paint }): DrawCommand[] => {
          const override = roles && getOwn(roles, role);
          const builtIn = getOwn(ROLES, role);
          const style = override && builtIn && (override.fill === undefined || override.stroke === undefined)
            ? {
              fill: override.fill ?? { color: chromeColorFrom(data, builtIn.fill) },
              stroke: override.stroke ?? { color: chromeColorFrom(data, builtIn.stroke) },
            }
            : override ?? (builtIn || !roles ? undefined : getOwn(roles, 'chrome')) ?? pathOverlayRoleStyle(role, data);
          const outline = style.stroke ? { stroke: { paint: style.stroke, width: { px: 1 } } } : {};
          if (!paint) return [{ kind: 'path', path, ...(style.fill ? { fill: { paint: style.fill } } : {}), ...outline }];
          const box = boundsOfPath(path);
          const fill = paint.fill && commandFill(paint.fill, box);
          const stroke = paint.stroke && commandStroke(paint.stroke, box);
          return [
            { kind: 'path', path, ...(fill ? { fill } : {}), ...(stroke ? { stroke } : {}) },
            ...(style.stroke ? [{ kind: 'path', path, ...outline } as DrawCommand] : []),
          ];
        }),
    },
  };
}
