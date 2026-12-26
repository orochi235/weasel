import { useEffect, useInsertionEffect, useLayoutEffect, useRef, version } from 'react';

const [major = 0, minor = 0] = version.split('.').map(Number);
/** Before 19.2, React skips the insertion cleanups of a tree removed while a Suspense boundary hides it. */
export const SKIPS_HIDDEN_REMOVALS = major < 19 || (major === 19 && minor < 2);

/**
 * Calls `onRemoval` when the component is removed, and not when a Suspense boundary or an Activity hides it: a hidden
 * component is still mounted, and shows again on reveal. It runs in the commit that removes the component, or for one
 * removed while hidden, soon after it, and may set state. Keep `onRemoval` one function for the component's life.
 *
 * Before React 19.2, StrictMode's replay of a mount's effects calls it too, though the component stays.
 */
export function useOnRemoval(onRemoval: () => void): void {
  // Hiding disconnects layout effects, and an Activity's passive ones too, but never insertion effects, so an insertion
  // cleanup marks a removal. It only marks, since an insertion effect may schedule no update.
  const removed = useRef(false);
  const hidden = useRef(false);
  const passiveOff = useRef(false);
  useInsertionEffect(() => {
    removed.current = false;
    return () => {
      removed.current = true;
      // Removed while an Activity hides it, no layout or passive cleanup is left to run.
      if (hidden.current && passiveOff.current) queueMicrotask(() => onRemoval());
    };
  }, [onRemoval]);
  useLayoutEffect(() => {
    hidden.current = false;
    return () => {
      if (removed.current) onRemoval();
      else hidden.current = true;
    };
  }, [onRemoval]);
  // Removed while a Suspense boundary hides it, the layout cleanup has already run, but the passive one has not.
  useEffect(() => {
    passiveOff.current = false;
    return () => {
      if (hidden.current && (removed.current || SKIPS_HIDDEN_REMOVALS)) onRemoval();
      else passiveOff.current = true;
    };
  }, [onRemoval]);
}
