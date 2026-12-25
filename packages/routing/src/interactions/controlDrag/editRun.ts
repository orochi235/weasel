import type { Edit } from '@weasel-js/ui-input';
import type { InvocationCtx } from '../actions/invoker';
import type { ControlDragRun, ControlRelease } from './controlDrag';

/** Options for {@link editRun}. */
export interface EditRunOptions<P> {
  /** Where the press itself put the part, previewed at once. A press that moves nothing leaves it out. */
  pressed?: P;
  /** What a release commits, where it means something a move there does not, such as a drop off the track. Null commits
   *  what `place` answers. */
  released?(release: ControlRelease): P | null;
  /** What a cancel puts back, where it is not what the edit began from; null for that. */
  restore?(): P | null;
  /** Asked after each render beside whether the edit is still open; false cancels. */
  live?(): boolean;
  /** The drag is over, however it ended, and its edit is about to end if it has not. */
  over?(): void;
}

/**
 * A control drag that drives `edit` with what `place` answers for each point; null places nothing there (a hidden
 * lane). The release point is placed before the commit, but only where the pointer has moved since it was last placed,
 * the press included: a press released where it landed changes nothing, whatever `place` would round that point to. An
 * edit that ends on its own takes the rest of the drag with it.
 */
export function editRun<P>(
  edit: Edit<P>, place: (at: { x: number; y: number }, ctx: InvocationCtx) => P | null, opts: EditRunOptions<P> = {},
): ControlDragRun {
  let last: { at: P } | null = null;
  const put = (at: P): void => {
    last = { at };
    edit.input(at);
  };
  if (opts.pressed !== undefined) put(opts.pressed);
  return {
    move(at, ctx) {
      const placed = place(at, ctx);
      if (placed !== null) put(placed);
    },
    end(how, release) {
      opts.over?.();
      if (how === 'cancel' || !release) {
        // Nothing to put back is no argument: a whole-value edit reads an explicit undefined as a value.
        const back = edit.open && opts.restore ? opts.restore() : null;
        if (back === null) edit.cancel();
        else edit.cancel(back);
        return;
      }
      if (!edit.open) return;
      let final: P | null = opts.released?.(release) ?? null;
      if (!edit.open) return;
      if (final === null && release.moved) final = place(release.at, release.ctx);
      if (!edit.open) return;
      if (final !== null) edit.commit(final);
      else if (last) edit.commit(last.at);
      else edit.commit();
    },
    live: () => edit.open && (opts.live?.() ?? true),
  };
}
