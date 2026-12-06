/**
 * One drag of a cut, apart from the gestures that drive it. The drag holds only the cut it moves and the gap the
 * pointer names; everything else (the rows, the other cuts, whether the list is held) is read from its list at each
 * step, so a change the owner makes mid-drag is kept, and a cut removed or a list held mid-drag ends it.
 */
import { gapAt, withCutMoved, type CutRules, type RowSpan } from '@weasel-js/ui-logic';

/** A cut drag in progress: the cuts as it would leave them, and the slot of the one it moves. */
export interface CutPreview {
  cuts: readonly string[];
  slot: number;
}

/** What a cut drag reads from its list, fresh at each step. */
export interface CutDragHost {
  ids: readonly string[];
  /** The cuts as the owner holds them. */
  cuts: readonly string[];
  rules: CutRules;
  axis: 'x' | 'y';
  /** Whether a cut may move now: the list is not held. */
  movable: boolean;
  /** Each row's extent along the axis, in client pixels, in list order. */
  spans(): RowSpan[];
  /** The cuts as the drag would leave them, and the slot it moves, each change; `null` when it ends. */
  onPreview(preview: CutPreview | null): void;
  onCutsChange(cuts: string[]): void;
}

export interface CutDrag {
  /** The pointer is at `pt`, in client pixels. */
  follow(pt: { x: number; y: number }): void;
  /** The list rendered: show the drag against its cuts now, or end it when its cut is gone or the list is held. */
  sync(): void;
  /** Ends the drag; a commit reports the cuts it leaves, if they differ from the owner's. */
  end(how: 'commit' | 'cancel'): void;
  readonly over: boolean;
}

/** Whether two arrays of cuts hold the same cuts in the same slots. */
export const sameCuts = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((c, i) => c === b[i]);

/**
 * Starts dragging the cut in `slot` of the host's cuts. `win` hears the drag's Escape: the window the list is in.
 * Under `rtl` a horizontal list's rows run right to left, so positions along it are read mirrored.
 */
export function startCutDrag(host: () => CutDragHost, slot: number, win: Window, dir: 'ltr' | 'rtl'): CutDrag {
  const cut = host().cuts[slot]!;
  let gap: number | null = null;
  let shown: CutPreview | null = null;
  let over = false;

  const mirrored = (): boolean => host().axis === 'x' && dir === 'rtl';
  const along = (pt: { x: number; y: number }): number => (host().axis === 'y' ? pt.y : mirrored() ? -pt.x : pt.x);
  const spans = (): RowSpan[] => (mirrored() ? host().spans().map((s) => ({ start: -s.end, end: -s.start })) : host().spans());

  /** The cuts the drag would leave now, or `null` when it can no longer move its cut. */
  const placed = (): CutPreview | null => {
    const h = host();
    const at = h.cuts.indexOf(cut);
    if (!h.movable || at < 0) return null;
    return { cuts: gap === null ? h.cuts : withCutMoved(h.ids, h.cuts, cut, gap, h.rules), slot: at };
  };

  const show = (): void => {
    const next = placed();
    if (!next) {
      drag.end('cancel');
      return;
    }
    if (shown && shown.slot === next.slot && sameCuts(shown.cuts, next.cuts)) return;
    shown = next;
    host().onPreview(next);
  };

  // The gesture dispatcher hears no keys, so the drag takes its own Escape.
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    drag.end('cancel');
  };

  const drag: CutDrag = {
    get over() { return over; },
    follow(pt) {
      if (over || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
      gap = gapAt(spans(), along(pt));
      show();
    },
    sync() {
      if (!over) show();
    },
    end(how) {
      if (over) return;
      over = true;
      win.removeEventListener('keydown', onKey, true);
      const next = how === 'commit' ? placed() : null;
      host().onPreview(null);
      if (next && !sameCuts(next.cuts, host().cuts)) host().onCutsChange([...next.cuts]);
    },
  };

  win.addEventListener('keydown', onKey, true);
  show();
  return drag;
}
