import { useEffect, useRef } from 'react';

/** What an action button reports to {@link usePreviewWhileNear}: the pointer and focus arriving and leaving, and a
 *  press, which takes the preview down until the next arrival. */
export interface PreviewNear {
  pointerEnter(): void;
  pointerLeave(): void;
  focus(): void;
  blur(): void;
  press(): void;
}

/** `preview` shown while the pointer is over the button or it holds focus, at most once at a time, and taken down
 *  when neither holds, on a press, when the button unmounts, or when it stops offering one. */
export function usePreviewWhileNear(preview: (() => () => void) | undefined): PreviewNear {
  const stop = useRef<(() => void) | null>(null);
  const near = useRef({ pointer: false, focus: false });
  const hide = () => {
    stop.current?.();
    stop.current = null;
  };
  const show = () => {
    if (preview && !stop.current) stop.current = preview();
  };
  const left = () => {
    if (!near.current.pointer && !near.current.focus) hide();
  };
  // Keyed on whether there is one, not its identity: a caller builds it each render.
  const offered = preview !== undefined;
  useEffect(() => {
    if (!offered) return undefined;
    return () => {
      stop.current?.();
      stop.current = null;
    };
  }, [offered]);
  return {
    pointerEnter: () => { near.current.pointer = true; show(); },
    pointerLeave: () => { near.current.pointer = false; left(); },
    focus: () => { near.current.focus = true; show(); },
    blur: () => { near.current.focus = false; left(); },
    press: hide,
  };
}
