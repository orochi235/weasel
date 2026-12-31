import { useCallback, useLayoutEffect, useMemo, useReducer, useState } from 'react';
import { useKitSetting, useKitSettings, useLatest } from '@weasel-js/react';
import { pointSnap } from '@weasel-js/core';
import { defineTool } from '@weasel-js/routing';
import type { Tool } from '@weasel-js/core';
import type { ToolOptionShare } from '@weasel-js/routing';
import type { PolygonPath } from '@weasel-js/geom';
import { cursorFor } from '@weasel-js/cursor';
import { icon } from '../icons.gen';
import { createPenActions } from './penActions';
import { penToolOptions } from './penOptions';
import { useCloseReachPx } from './closeReach';
import { createPenPreviewLayer, penAnchorRadiusPx } from './penPreviewLayer';
import { FINISH_CLICK_MODS, freshScratch, resetScratch } from './penScratch';
import { createPenTrail } from './penTrail';
import type { PenPlane } from './penTargets';

/**
 * In-progress pen anchor. A click places a corner, with no handles. A drag
 * sets `outHandle` to the drag point and `inHandle` to its mirror through
 * the anchor, which shapes the segment coming into it.
 */
export interface PenDraftAnchor {
  x: number;
  y: number;
  outHandle?: { x: number; y: number };
  inHandle?: { x: number; y: number };
  /** True once Alt is held during the anchor's latest handle drag: from then
   *  on that drag leaves the in-handle where it is, and an anchor dragged with
   *  Alt down from the start gets none. */
  altBroken?: boolean;
}

/** One in-progress subpath of the pen tool: its anchors so far, and whether
 *  the user has closed it. */
export interface PenSubpath {
  anchors: PenDraftAnchor[];
  closed: boolean;
  /** Begun by the press right after one that closed and committed a path:
   *  the second click of a double click on the first anchor, which the
   *  double click takes back. */
  followsClose?: boolean;
}

/**
 * Mutable state shared across pen-tool gestures. The hook keeps a single
 * instance for its life and changes it in place, so click-by-click state
 * survives gesture boundaries and the tool's preview overlay reads the same
 * object.
 *
 * The pen draws new nodes, and extends an existing node's open subpath from
 * one of its ends (see `continuing`). Reshaping an existing path is anchor
 * editing: double-click a path to enter edit mode.
 */
export interface PenScratch {
  finishedSubpaths: PenSubpath[];
  current: PenSubpath | null;
  cursor: { x: number; y: number } | null;
  draggingHandleAt: number | null;
  /** Set while a handle drag from the first anchor is closing the current
   *  subpath, so the preview draws it closed before the release. */
  closingDrag?: boolean;
  closeHintActive: boolean;
  /** Set while the pen is extending an existing node's open subpath rather
   *  than drawing a new node. `current` then starts as that subpath (turned
   *  around when it was picked up by its first anchor), and the commit
   *  writes back into the node. */
  continuing: PenContinuation | null;
  /** The world every point of the draft is held in: the stored world of the
   *  layer the drawing lands on, the continued node's or the one the `insert`
   *  dep names, which the camera's world reaches through that layer's
   *  parallax as it is at each press. Null: the camera's own world. */
  plane: PenPlane | null;
  /** The last press closed or joined, and committed, a path; the next subpath begun
   *  `followsClose`. */
  justClosed?: boolean;
  /** What the last click did, which a double click's finish takes back. */
  lastPress?: 'appended' | 'pickedUp' | 'closed' | 'joined';
  /** What the click before it did. */
  pressBefore?: 'appended' | 'pickedUp' | 'closed' | 'joined';
}

/** Which existing subpath the pen picked up, and the node's path as it was. */
export interface PenContinuation {
  id: string;
  /** Index of the picked-up subpath within `original`. */
  sub: number;
  /** True when it was picked up by its first anchor, so `current` runs
   *  backwards and is turned around again on commit. */
  reversed: boolean;
  /** The node's path at pick-up, in the world it is stored in, the draft's `plane`. */
  original: PolygonPath;
}

/** Options for `usePenTool`: when a closed subpath commits. A finished path
 *  is inserted through the `insert` dep as kind `'path'`, the route every
 *  shape tool takes, so a consumer shapes the node by overriding that dep.
 *  Anchors, the rubber band and the handles snap through the `snap` dep's
 *  `point` sessions, about the anchor placed before. */
export interface UsePenToolOptions {
  /** Auto-select the new object after commit. Default `true`. */
  autoSelect?: boolean;
  /** When true (default), clicking the first anchor to close a subpath
   *  commits immediately — the closed region renders with its fill right
   *  away. When false, the closed subpath stays in scratch so the user can
   *  start another subpath; commit then fires on Enter / ⌘-click /
   *  double-click, producing a compound path. Switching tools first discards
   *  it, as Escape does. The `autoCommitOnClose` option's default. */
  autoCommitOnClose?: boolean;
  /** Laid over the pen's own option shares: `{ fill: null }` keeps the pen's
   *  fill its own. Keep it stable across renders. */
  share?: ToolOptionShare;
  /** Screen-px hit radius for "click first anchor to close". Default the `targets.penCloseHitPx` kit setting, else `8`.
   *  Measured as a screen-space circle, so it stays round under non-uniform
   *  zoom; aligns with `useSelectTool.handleHitRadius`. */
  closeHitRadius?: number;
}

/**
 * Active-slot Tool: click + drag to build a `PolygonPath` anchor by anchor.
 *
 * Click places a corner anchor; click-drag places an anchor with an
 * outgoing bezier handle; click-the-first-anchor closes the subpath; Enter
 * open-finishes; Esc discards, and so does a tool switch. Shift constrains the placement-drag handle to 0/45/90/135°;
 * Alt during drag breaks the handle mirror for the next segment.
 *
 * Reshaping an existing path is not this tool's job — see {@link PenScratch}.
 */
export function usePenTool(
  options: UsePenToolOptions = {},
): Tool {
  const { autoSelect = true, autoCommitOnClose, closeHitRadius, share } = options;
  const toolOptions = useMemo(() => penToolOptions(share, autoCommitOnClose), [share, autoCommitOnClose]);

  const [scratch] = useState(freshScratch);

  const kitSettings = useKitSettings();
  const closePx = useCloseReachPx(closeHitRadius);
  // The overlay reads these from the store as it draws. Reading them here renders the pen again when one changes, which
  // is what repaints a draft under a still pointer.
  useKitSetting('targets.penAnchorRadiusPx');
  useKitSetting('targets.penHandleDotRadiusPx');
  useKitSetting('targets.penCloseHintRadiusPx');
  const optsRef = useLatest({ autoSelect, toolOptions, kitSettings });
  const [snaps] = useState(pointSnap);

  // Scratch mutations alone don't trigger React re-renders, so the preview
  // layer would not repaint. Force a render after every scratch mutation.
  const [, forceRender] = useReducer((x: number) => x + 1, 0);
  const [overlay] = useState(() => createPenPreviewLayer({ state: scratch, kitSettings: () => optsRef.current.kitSettings }));

  const trail = useMemo(
    () => createPenTrail(scratch, snaps, forceRender),
    [scratch, snaps],
  );

  const actions = useMemo(
    () => createPenActions({
      scratch, snaps, trail, settings: () => optsRef.current,
      anchorPx: () => penAnchorRadiusPx(optsRef.current.kitSettings), repaint: forceRender,
    }),
    [scratch, snaps, trail, optsRef],
  );

  useLayoutEffect(() => { trail.reach(closePx); }, [trail, closePx]);
  const onDeactivate = useCallback(() => {
    // Anything still in scratch is incomplete. Switching tools discards it.
    resetScratch(scratch);
    trail.stop();
  }, [scratch, trail]);

  return useMemo(() => {
    return defineTool({
      id: 'pen',
      keybinding: { key: 'P' },
      capabilities: ['path.create'],
      hookName: 'usePenTool',
      options: toolOptions,
      cursor: () =>
        scratch.closeHintActive
          ? 'pointer'
          : cursorFor('pen', { fallback: 'crosshair' }),
      presentation: {
        label: 'Pen',
        icon: icon('core:pen'),
        group: 'draw',
      },
      actions,
      overlay,
      overlayPosition: 'before-selection',

      onDeactivate,

      bindings: [
        // Plain click places an anchor; ⌘/Ctrl-click open-finishes, the more specific binding, and
        // when it declines (fewer than two anchors) the click places one.
        { spec: { kind: 'click' as const, mods: { mod: 'optional' as const, shift: 'optional' as const, alt: 'optional' as const } }, actionId: 'pen.placeAnchor', opts: { id: 'pen.click' } },
        { spec: { kind: 'click' as const, mods: FINISH_CLICK_MODS }, actionId: 'pen.finishOpen', opts: { id: 'pen.modClick' } },
        // Double-click on the last anchor also open-finishes.
        {
          spec: { kind: 'doubleClick' as const, mods: { shift: 'optional' as const, alt: 'optional' as const } },
          actionId: 'pen.finishOpen',
          opts: { id: 'pen.doubleClick', params: { viaDoubleClick: true } },
        },
        { spec: { kind: 'drag' as const, mods: { shift: 'optional' as const, alt: 'optional' as const, ctrl: 'optional' as const } }, actionId: 'pen.dragHandle', opts: { id: 'pen.drag' } },
        { spec: { kind: 'key' as const, key: 'Enter' }, actionId: 'pen.finish', opts: { id: 'pen.finish' } },
        { spec: { kind: 'key' as const, key: 'Escape' }, actionId: 'pen.cancel', opts: { id: 'pen.cancel' } },
      ],
    });
  }, [scratch, actions, onDeactivate, overlay, toolOptions]);
}
