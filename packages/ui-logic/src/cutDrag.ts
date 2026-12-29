/**
 * One drag of a cut, apart from the gestures that drive it. The drag holds only the cut it moves and the last
 * pointer position; everything else (the rows, the other cuts, whether the list is held) is read from its list at each
 * step, so a change the owner makes mid-drag is kept, and a cut removed or a list held mid-drag ends it.
 */
import { cutRangeIn, gapAt, withCutMoved, type CutRules, type RowSpan } from './cuts';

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

/** One drag of a cut, as {@link startCutDrag} runs it. */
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

/** Whether `host` lets `cut` move now: the list is not held and the cut has somewhere to go. */
export function canDragCut(host: Pick<CutDragHost, 'movable' | 'ids' | 'cuts' | 'rules'>, cut: string): boolean {
  return host.movable && cutRangeIn(host.ids, host.cuts, cut, host.rules) !== null;
}

/**
 * Where the gaps `cut` may move to lie along the list's axis, in client pixels: from the row before its first gap to
 * the row after its last, open on a side that is the list's own end. Null when the cut cannot move. A drag's edge
 * scroll stops there, so it never carries the cut past where it can go.
 */
export function cutWall(host: CutDragHost, cut: string): { from: number; to: number } | null {
  const range = canDragCut(host, cut) ? cutRangeIn(host.ids, host.cuts, cut, host.rules) : null;
  const spans = host.spans();
  if (!range || spans.length === 0) return null;
  const reach = spans.slice(Math.max(0, range.min - 1), Math.min(spans.length, range.max + 1));
  if (reach.length === 0) return null;
  // Rows can run either way on screen: right to left across a row under rtl.
  const forward = spans[0]!.start <= spans[spans.length - 1]!.start;
  const openHead = range.min === 0;
  const openTail = range.max >= spans.length;
  const from = (forward ? openHead : openTail) ? Number.NEGATIVE_INFINITY : Math.min(...reach.map((s) => s.start));
  const to = (forward ? openTail : openHead) ? Number.POSITIVE_INFINITY : Math.max(...reach.map((s) => s.end));
  return { from, to };
}

/**
 * Starts dragging `cut`, one of the host's cuts.
 * Under `rtl` a horizontal list's rows run right to left, so positions along it are read mirrored.
 */
export function startCutDrag(host: () => CutDragHost, cut: string, dir: 'ltr' | 'rtl'): CutDrag {
  let pointer: { x: number; y: number } | null = null;
  let shown: CutPreview | null = null;
  let over = false;

  const mirrored = (): boolean => host().axis === 'x' && dir === 'rtl';
  const along = (pt: { x: number; y: number }): number => (host().axis === 'y' ? pt.y : mirrored() ? -pt.x : pt.x);
  const spans = (): RowSpan[] => (mirrored() ? host().spans().map((s) => ({ start: -s.end, end: -s.start })) : host().spans());

  /** The cuts the drag would leave now, or `null` when it can no longer move its cut. */
  const placed = (): CutPreview | null => {
    const h = host();
    const at = h.cuts.indexOf(cut);
    if (!canDragCut(h, cut)) return null;
    const gap = pointer === null ? null : gapAt(spans(), along(pointer));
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

  const drag: CutDrag = {
    get over() { return over; },
    follow(pt) {
      if (over || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
      pointer = pt;
      show();
    },
    sync() {
      if (!over) show();
    },
    end(how) {
      if (over) return;
      over = true;
      const h = host();
      const next = how === 'commit' && canDragCut(h, cut) ? shown : null;
      h.onPreview(null);
      if (next && !sameCuts(next.cuts, h.cuts)) h.onCutsChange([...next.cuts]);
    },
  };

  show();
  return drag;
}
