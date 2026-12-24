import { useEffect, useRef, type FocusEvent, type PointerEvent } from 'react';
import { deepEqual } from '@weasel-js/registry';
import { activeNear } from '../../focusNear';

/** What an action button reports to {@link usePreviewWhileNear}: the pointer and focus arriving and leaving, a touch
 *  the browser took over, and a press, which takes the preview down until the next arrival. */
export interface PreviewNear {
  pointerEnter(e: PointerEvent): void;
  pointerLeave(): void;
  pointerCancel(): void;
  focus(e: FocusEvent): void;
  blur(): void;
  press(): void;
}

/**
 * `preview` shown while the pointer hovers over the button or it holds focus, at most once at a time: from the moment
 * both hold, whichever came first, until neither the pointer nor focus is there, a press, the button unmounting, or its
 * offering none. `of` says what is previewed, compared by value (a class instance or a function by identity): when it
 * changes, the preview is taken down and shown again. A new `preview` function alone changes nothing, since a caller
 * builds it each render. A touch is not hover, nor is the focus its tap brings an arrival.
 */
export function usePreviewWhileNear(preview: (() => () => void) | undefined, of: unknown): PreviewNear {
  const up = useRef<{ of: unknown; stop: () => void } | null>(null);
  const near = useRef({ pointer: false, focus: null as Element | null, dismissed: false, tapping: false });
  const hide = () => {
    const was = up.current;
    up.current = null;
    was?.stop();
  };
  const settle = () => {
    const { pointer, focus, dismissed } = near.current;
    const wanted = preview !== undefined && !dismissed && (pointer || focus !== null);
    if (up.current && (!wanted || !deepEqual(up.current.of, of))) hide();
    if (wanted && !up.current) up.current = { of, stop: preview() };
  };
  useEffect(() => {
    // A focused button that turns natively disabled loses focus with no blur.
    const { focus } = near.current;
    if (focus && activeNear(focus) !== focus) near.current.focus = null;
    settle();
  });
  useEffect(() => () => {
    const was = up.current;
    up.current = null;
    was?.stop();
  }, []);
  const report = (now: Partial<typeof near.current>) => {
    Object.assign(near.current, now);
    settle();
  };
  return {
    pointerEnter: (e) => {
      if (e.pointerType === 'touch') near.current.tapping = true;
      else report({ pointer: true, dismissed: false, tapping: false });
    },
    pointerLeave: () => report({ pointer: false }),
    pointerCancel: () => { near.current.tapping = false; },
    focus: (e) => report({ focus: e.currentTarget, dismissed: near.current.tapping, tapping: false }),
    blur: () => report({ focus: null }),
    press: () => report({ dismissed: true, tapping: false }),
  };
}
