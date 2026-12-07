import { createContext, useContext, useEffect, useState } from 'react';

/**
 * Subscribes to changes in the transform what sits inside a camera is shown at — a `<Stage>`'s zoom — which no
 * `ResizeObserver` reports. Returns the unsubscribe.
 */
export type TransformChanges = (fn: () => void) => () => void;

/** The transform changes of the cameras around the caller, or `null` inside none. */
export const TransformChangesContext = createContext<TransformChanges | null>(null);

/**
 * For a camera that transforms what it holds: the subscription to hand its content, which passes on the changes of
 * any camera around it too, and `changed` to call after each change of its own.
 */
export function useTransformSource(): { changes: TransformChanges; changed: () => void } {
  const around = useContext(TransformChangesContext);
  const [source] = useState(() => {
    const listeners = new Set<() => void>();
    return {
      changes: (fn: () => void) => {
        listeners.add(fn);
        return () => {
          listeners.delete(fn);
        };
      },
      changed: () => {
        for (const fn of [...listeners]) fn();
      },
    };
  });
  useEffect(() => around?.(source.changed), [around, source]);
  return source;
}
