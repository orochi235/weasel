import type { ReactNode } from 'react';
import s from './Packages.module.css';

/** Draws `children` once `value` has loaded, and says so when it could not. */
export function Loading<T>({ value, what, children }: {
  value: T | null | 'failed';
  /** What is being loaded, as the subject of "could not be loaded". */
  what: string;
  children: (loaded: T) => ReactNode;
}) {
  if (value === null || value === 'failed') {
    // One status element for both, so a screen reader hears the change from one to the other.
    return (
      <p className={value === null ? s.loading : s.note} role="status">
        {value === null ? `${what} is loading.` : `${what} could not be loaded. Reload the page to try again.`}
      </p>
    );
  }
  return <>{children(value)}</>;
}
