import { useCallback, useLayoutEffect, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import { useEditDraft } from '../../useEditDraft';
import { useAttachRef } from '../../useAttachRef';

/**
 * A range's edit callbacks, `docs/conventions.md` ("Edit callbacks") under value names, since `onInput`,
 * `onChange` and `onCancel` are the native element's own events: `onValueInput` previews each move,
 * `onValueChange` commits once per drag or key step, and `onValueCancel` follows Escape mid-drag, a canceled pointer, an unmount,
 * or a drag that previewed and came back to where it began.
 */
export interface RangeEditProps {
  onValueInput?: (next: number) => void;
  onValueChange?: (next: number) => void;
  onValueCancel?: () => void;
}

interface OpenEdit {
  from: number;
  last: number;
  canceled: boolean;
}

/**
 * The edit protocol over a native range. The value to draw, and a ref callback for the input. `thumb` is where the
 * native thumb draws a value, so an edit that ends where the thumb began cancels rather than commits.
 *
 * A native range fires `input` through a drag and `change` once at its end (once per key step from the keyboard),
 * and React's `onChange` sees only the first, so both are read off listeners of the element's own.
 */
export function useRangeEdit(value: number, cb: RangeEditProps, refuses: boolean, thumb: (v: number) => number) {
  const draft = useEditDraft<number>(value, { onInput: cb.onValueInput, onChange: cb.onValueChange, onCancel: cb.onValueCancel }, Object.is);
  // A range given none of them is a plain native one, drawing `value` throughout.
  const reports = cb.onValueInput !== undefined || cb.onValueChange !== undefined || cb.onValueCancel !== undefined;
  const live = useLatest({ draft, refuses: refuses || !reports, thumb });
  // The edit outlives the ref callback, which a new forwarded ref replaces on the same input mid-drag.
  const session = useRef<RangeSession | null>(null);
  const attach = useCallback((el: HTMLInputElement) => {
    if (session.current?.el === el) return session.current.listen();
    session.current?.end();
    session.current = createRangeSession(el, live);
    return session.current.listen();
  }, [live]);
  useLayoutEffect(() => () => session.current?.end(), []);
  return { shown: reports ? draft.shown : value, ref: useAttachRef(attach) };
}

interface Live {
  draft: ReturnType<typeof useEditDraft<number>>;
  refuses: boolean;
  thumb: (v: number) => number;
}

interface RangeSession {
  el: HTMLInputElement;
  /** Puts the session's listeners on its input, and returns their removal. */
  listen: () => () => void;
  /** Cancels an open edit and drops the press's listeners. */
  end: () => void;
}

/** The edit state and listeners of one input, read through `live` so they outlive the render that made them. */
function createRangeSession(el: HTMLInputElement, live: { readonly current: Live }): RangeSession {
  let edit: OpenEdit | null = null;
  // What a release committed, so the `change` a browser fires after it is not a second edit.
  let released: number | null = null;
  const read = () => Number(el.value);
  const open = (): OpenEdit => (edit ??= { from: live.current.draft.shown, last: live.current.draft.shown, canceled: false });
  const cancel = (e: OpenEdit) => {
    e.canceled = true;
    live.current.draft.onInput(e.from);
    live.current.draft.onCancel();
  };
  // An edit that ends where the thumb began, or on a range held while it was open, cancels: it changed nothing,
  // or comes from a control that now refuses, and a caller that opened something on its previews still hears it end.
  const commit = () => {
    const done = edit;
    edit = null;
    if (done === null || done.canceled) return done;
    if (live.current.refuses || done.last === live.current.thumb(done.from)) cancel(done);
    else live.current.draft.onChange(done.last);
    return done;
  };
  const onInput = () => {
    if (live.current.refuses) return;
    released = null;
    const e = open();
    if (e.canceled) return;
    e.last = read();
    live.current.draft.onInput(e.last);
  };
  const onChange = () => {
    if (live.current.refuses || edit?.canceled) return;
    if (edit === null) {
      const at = read();
      const echo = at === released;
      released = null;
      if (echo || at === live.current.thumb(live.current.draft.shown)) return;
      onInput();
    }
    commit();
  };
  // The pointer that pressed: only its release or loss ends the drag. The unmount's call, with no event, always does.
  let pointer: number | null = null;
  const ours = (ev?: Event) => ev === undefined || pointer === null || (ev as PointerEvent).pointerId === pointer;
  // Whether a browser fires `change` before the release or after it, or not at all for a drag back to where it began.
  const unlisten = () => {
    pointer = null;
    const doc = el.ownerDocument;
    doc.removeEventListener('pointerup', onRelease);
    doc.removeEventListener('pointercancel', onLost);
    doc.defaultView?.removeEventListener('keydown', onKey, true);
  };
  // A canceled drag the native range moved on after leaves its value as the echo, so a trailing `change` commits nothing.
  const onRelease = (ev?: Event) => {
    if (!ours(ev)) return;
    if (edit?.canceled) {
      released = read();
      edit = null;
    } else released = commit()?.last ?? released;
    unlisten();
  };
  // A pointer the browser took (a scroll, a pinch) or whose capture went elsewhere cancels; the `change` that may
  // trail it is an echo of the drag.
  const onLost = (ev?: Event) => {
    if (!ours(ev)) return;
    if (edit && !edit.canceled) cancel(edit);
    if (edit) released = read();
    edit = null;
    unlisten();
  };
  // A second pointer pressing mid-drag leaves the first in charge; one left over from a press that never ended does not.
  const onPress = (ev: Event) => {
    if (pointer === null || edit === null) pointer = (ev as PointerEvent).pointerId;
    // The input's own document and window, which differ from the script's for a range portaled into an iframe.
    const doc = el.ownerDocument;
    doc.addEventListener('pointerup', onRelease);
    doc.addEventListener('pointercancel', onLost);
    doc.defaultView?.addEventListener('keydown', onKey, true);
  };
  // Heard on the window's capture through a press, so the Escape that ends a drag does not also close the dialog it is in.
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || ev.isComposing || edit === null || edit.canceled) return;
    ev.preventDefault();
    ev.stopPropagation();
    cancel(edit);
  };
  // A blur through a pointer drag (focus moved by a script) leaves the drag to end at its release.
  const onBlur = () => {
    if (pointer !== null) return;
    if (edit?.canceled) edit = null;
    else commit();
  };
  const listeners = {
    input: onInput, change: onChange, pointerdown: onPress, pointerup: onRelease, pointercancel: onLost,
    lostpointercapture: onLost, keydown: onKey, blur: onBlur,
  } as const;
  const listen = () => {
    for (const [type, fn] of Object.entries(listeners)) el.addEventListener(type, fn as EventListener);
    return () => {
      for (const [type, fn] of Object.entries(listeners)) el.removeEventListener(type, fn as EventListener);
    };
  };
  const end = () => {
    if (edit && !edit.canceled) cancel(edit);
    onRelease();
  };
  return { el, listen, end };
}
