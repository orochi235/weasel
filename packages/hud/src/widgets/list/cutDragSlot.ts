import { startCutDrag, type CutDrag, type CutDragHost, type CutPreview } from '@weasel-js/ui-logic';

/** A HUD list's one cut drag, run by ui-logic's {@link startCutDrag}: armed by a press, placed from the first move on,
 *  and read against its list afresh at each step. Each step answers whether what the list draws changed. */
export interface CutDragSlot {
  /** The cuts as the drag would leave them, once it has moved; `owner` otherwise. */
  shown(owner: readonly string[]): readonly string[];
  /** The slot of the cut being dragged, once the pointer has moved. */
  readonly dragging: number | null;
  /** Whether a drag is armed or in progress. */
  readonly live: boolean;
  /** Arm a drag of `cut`; it places nothing until the first move. */
  arm(cut: string): void;
  /** The pointer moved to canvas point `pt`. */
  move(pt: { x: number; y: number }, owner: readonly string[]): boolean;
  /** The pointer came up at `pt`: commits what the moves placed, and nothing when there was no move. */
  release(pt: { x: number; y: number }): boolean;
  /** End the drag, committing or not; answers whether one was armed or in progress. */
  end(how: 'commit' | 'cancel'): boolean;
  /** Place the drag again against the list as it is now, or end it when its cut is gone or can no longer move. */
  sync(owner: readonly string[]): boolean;
}

/** A list's drag slot over `host()`, which it reads at each step; the host's `onPreview` is the slot's own. */
export function createCutDragSlot(host: () => Omit<CutDragHost, 'onPreview'>): CutDragSlot {
  let drag: CutDrag | null = null;
  let moved = false;
  let preview: CutPreview | null = null;
  const hostWithPreview = (): CutDragHost => ({ ...host(), onPreview: (p) => { preview = p; } });
  const live = (): CutDrag | null => (drag && !drag.over ? drag : null);
  const clear = () => { drag = null; moved = false; preview = null; };
  const shown = (owner: readonly string[]) => (live() && moved && preview ? preview.cuts : owner);

  const slot: CutDragSlot = {
    shown,
    get dragging() { return live() && moved && preview ? preview.slot : null; },
    get live() { return live() !== null; },
    arm(cut) {
      slot.end('cancel');
      drag = startCutDrag(hostWithPreview, cut, 'ltr');
    },
    move(pt, owner) {
      const d = live();
      if (!d) return false;
      const before = shown(owner);
      moved = true;
      d.follow(pt);
      if (d.over) { clear(); return true; }
      return shown(owner) !== before;
    },
    release(pt) {
      const d = live();
      if (!d) return false;
      if (moved) d.follow(pt);
      return slot.end('commit');
    },
    end(how) {
      const d = live();
      if (d) d.end(how);
      clear();
      return d !== null;
    },
    sync(owner) {
      const d = live();
      if (!d) return false;
      const before = shown(owner);
      d.sync();
      if (d.over) { clear(); return true; }
      return shown(owner) !== before;
    },
  };
  return slot;
}
