import { useCallback, useMemo, useState } from 'react';
import { defineTool } from '@weasel-js/core';
import type { Tool } from '@weasel-js/core';
import { insertBindingBehaviors, type InsertToolOptions } from '../shared/insertToolOptions';
import { defineAction, shareToolOptions, withToolOptionDefault, type WorldPoint } from '@weasel-js/routing';
import { DEFAULT_SHAPE_PAINT, shapeToolOptions } from '../shared/styleOptions';
import { countStepBindings, createCountStepper } from '../shared/countOption';
import { cursorFor } from '@weasel-js/cursor';
import { icon } from '../../icons.gen';
import { INSERT_REPOSITION_BINDING } from '../../actions/insert/repositionAction';
import { STAR_INSERT_PARAMS } from '../../actions/insert/params';
import { INSERT_DRAG_MODS } from '../../actions/insert/action';

/** A point in world coordinates. */
export type StarPoint = WorldPoint;

/** Options for `useStarTool`. */
export interface UseStarToolOptions extends InsertToolOptions {
  label?: string;
  /** The point count before its user changes it, the `points` option's
   *  default. Persists across gestures, adjustable
   *  mid-drag via ArrowUp/Down or wheel (range 3–32). */
  points?: number;
  /** The inner-radius / outer-radius ratio before its user changes it, the
   *  `innerRadiusRatio` option's default. Default 0.5. */
  innerRatio?: number;
}

/** The star tool's options: the style it draws with, shared with every shape tool, and its points and inner radius. */
export const STAR_TOOL_OPTIONS = shapeToolOptions({
  actionId: 'insert', name: 'Star', keys: ['fill', 'stroke', 'strokeWidth', 'fillRule'],
  style: { fill: DEFAULT_SHAPE_PAINT, stroke: null }, own: STAR_INSERT_PARAMS.children,
});

/** {@link useStarTool}'s options, and what to call when a gesture changes the point count, so the live preview
 *  repaints. */
export interface CreateStarToolOptions extends UseStarToolOptions {
  onCountChange?: () => void;
}

/**
 * Star tool. A drag spans the star's box from the press, as the rect tool's
 * does; with Alt held the press is its center instead. Release commits via
 * `insertAction`. Inner radius = outer × `innerRatio` (default 0.5). Point
 * count defaults to 5, adjustable mid-gesture via ArrowUp/Down or wheel,
 * and Shift+wheel rotates it, Alt held or not.
 *
 * Live preview painted by the dispatcher overlay layer reading
 * `insertAction.overlay()`. Consumers wanting custom star geometry
 * override the `insert` dep.
 *
 * A point change mid-drag calls `onCountChange`.
 */
export function createStarTool(options: CreateStarToolOptions = {}): Tool {
  const { points, innerRatio, label = 'Star', behaviors, share } = options;
  const toolOptions = withToolOptionDefault(
    withToolOptionDefault(shareToolOptions(STAR_TOOL_OPTIONS, share), 'points', points), 'innerRadiusRatio', innerRatio,
  );
  const step = createCountStepper('star', toolOptions, 'points');
  const adjust = defineAction({
    id: 'star.adjustPoints',
    label: 'Star — adjust points',
    requires: ['toolOptionValues'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        if (step(deps.toolOptionValues, params)) options.onCountChange?.();
      },
    },
  });
  return defineTool({
    id: 'star',
    capabilities: ['shape.create'],
    hookName: 'useStarTool',
    options: toolOptions,
    cursor: cursorFor('crosshair', { mark: 'star', fallback: 'crosshair' }),
    // Registered by core's `useContributionRoles`, inside the ActionsProvider —
    // see `ToolDef.actions` for why the hook can't register it itself.
    actions: [adjust],
    presentation: {
      label,
      group: 'shape',
      icon: icon('star'),
    },
    bindings: [
      // Default = drag from corner; anchor dot in the overlay sells
      // the click point. Alt flips to center mode (live toggle).
      {
        spec: { kind: 'drag', mods: INSERT_DRAG_MODS },
        actionId: 'insert',
        opts: { id: 'star.drag', params: { kind: 'star' }, ...insertBindingBehaviors(behaviors) },
      },
      INSERT_REPOSITION_BINDING,
      // Wheel and ArrowUp/Down during the drag → the point count, Alt held or not.
      ...countStepBindings('star.adjustPoints', { wheel: 'star.wheelPoints', more: 'star.morePoints', fewer: 'star.fewerPoints' }),
      {
        spec: { kind: 'wheel', phase: 'engaged', mods: { shift: true, alt: 'optional' } },
        actionId: 'insert.rotate',
        opts: { id: 'star.wheelRotation' },
      },
    ],
  });
}

/** {@link createStarTool}, kept while its options are, re-rendering its caller when the point count changes. */
export function useStarTool(options: UseStarToolOptions = {}): Tool {
  const { points, innerRatio, label = 'Star', behaviors, share } = options;
  const [, setTick] = useState(0);
  const onCountChange = useCallback(() => setTick((n) => n + 1), []);
  return useMemo(
    () => createStarTool({ points, innerRatio, label, behaviors, share, onCountChange }),
    [points, innerRatio, label, behaviors, share, onCountChange],
  );
}
