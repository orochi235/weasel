import { useEffect, useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import { createEmitter, isFiniteNumber } from '@weasel-js/registry';
import type { ToolKeybinding } from '@weasel-js/routing';
import { ANY_MODS, defineTool, type AnyScene, type Tool } from '@weasel-js/core';
import {
  createGirthActions, DEFAULT_GIRTH_REACH_PX, GIRTH_CLEAR_ID, GIRTH_DRAG_ID, GIRTH_HOVER_ID, GIRTH_UNHOVER_ID,
  refocused, type GirthEnv, type GirthFocus,
} from './girthActions';
import { createGirthOverlay } from './girthOverlay';
import { icon } from '../icons.gen';
import type {} from '../actionParamSchema';
import * as groups from '@weasel-js/core/groups';

/** Options for `useGirthTool`. */
export interface UseGirthToolOptions {
  /** Override the default keybinding (`{ key: 'W', shift: true }`). Pass `null` to omit. */
  keybinding?: ToolKeybinding | null;
  /** Screen px around a stroke's edge within which a press takes hold of it,
   *  and along the path within which it takes the anchor there rather than
   *  inserting one. Default 6. Given, it wins over the reach the last-operation panel last set for a drag;
   *  one that is not a positive finite number is ignored. */
  reachPx?: number;
}

/** `px` when it is a reach a press can use. */
const usableReach = (px: number | undefined): number | undefined => (isFiniteNumber(px) && px > 0 ? px : undefined);

/**
 * Girth tool: shapes a stroke's width along its length, into its
 * `vertexWidths`, by dragging the stroke's edges. Hovering near either edge
 * marks the grab point on it and the width point a press there moves: the
 * anchor at that spot, or a new one inserted between two, keeping the path's
 * shape. Dragging moves the grabbed edge along the path's normal, the other
 * edge mirroring it so the width stays centered; inward pinches it, down to
 * zero. With Alt held only the grabbed edge moves, writing a `{ left, right }`
 * pair. Either drag is live and one undo entry. Alt-click on a width point
 * clears it, so it takes the stroke's own width. The last stroke touched shows
 * its anchors, with a line across the stroke at each that has a width.
 */
export function useGirthTool(options: UseGirthToolOptions = {}): Tool {
  const opts = useLatest({ reachPx: usableReach(options.reachPx) });
  const env = useMemo(() => {
    const changed = createEmitter();
    const held: { focus: GirthFocus | null; reach: number | null } = { focus: null, reach: null };
    const setFocus = (next: GirthFocus | null) => {
      held.focus = next;
      changed.emit();
    };
    const watched: { scene: AnyScene | null; scale: number; version: number; off: (() => void) | null } = {
      scene: null, scale: 1, version: -1, off: null,
    };
    const follow = (scene: AnyScene) => {
      const version = scene.getContentVersion();
      if (version === watched.version) return;
      watched.version = version;
      const next = held.focus && refocused(scene, held.focus, watched.scale);
      if (next !== held.focus) setFocus(next);
    };
    const value: GirthEnv & { listen(fn: () => void): () => void; dispose(): void } = {
      focus: () => held.focus,
      setFocus,
      reachPx: () => opts.current.reachPx ?? held.reach ?? DEFAULT_GIRTH_REACH_PX,
      reachOverride: () => opts.current.reachPx,
      noteReach: (px) => {
        held.reach = px;
      },
      noteScene: (scene, scale) => {
        watched.scale = scale;
        if (scene === watched.scene) return;
        watched.off?.();
        watched.scene = scene;
        watched.version = scene.getContentVersion();
        watched.off = scene.subscribe(() => follow(scene));
      },
      listen: changed.subscribe,
      dispose: () => {
        watched.off?.();
        watched.off = null;
        watched.scene = null;
      },
    };
    return value;
  }, [opts]);
  useEffect(() => () => env.dispose(), [env]);

  const actions = useMemo(() => createGirthActions(env), [env]);
  const overlay = useMemo(() => createGirthOverlay({ focus: env.focus, subscribe: env.listen }), [env]);

  const { keybinding } = options;
  return useMemo(() => defineTool({
    id: 'girth',
    capabilities: ['edits-page'],
    hookName: 'useGirthTool',
    cursor: 'crosshair',
    presentation: { label: 'Girth', group: groups.path, icon: icon('girth') },
    ...(keybinding === null ? {} : { keybinding: keybinding ?? { key: 'W', shift: true } }),
    actions,
    overlay,
    onDeactivate: () => env.setFocus(null),
    bindings: [
      {
        spec: { kind: 'drag', mods: { shift: 'optional', alt: 'optional' } },
        actionId: GIRTH_DRAG_ID,
        opts: { id: 'girth.drag', params: () => (opts.current.reachPx === undefined ? {} : { reachPx: opts.current.reachPx }) },
      },
      { spec: { kind: 'click', mods: { alt: true } }, actionId: GIRTH_CLEAR_ID, opts: { id: 'girth.clear' } },
      { spec: { kind: 'hover', mods: ANY_MODS }, actionId: GIRTH_HOVER_ID, opts: { id: 'girth.hover' } },
      { spec: { kind: 'hover', motion: 'leave', mods: ANY_MODS }, actionId: GIRTH_UNHOVER_ID, opts: { id: 'girth.leave' } },
    ],
  }), [actions, overlay, keybinding, env, opts]);
}
