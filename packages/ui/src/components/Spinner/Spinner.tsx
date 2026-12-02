import type { ReactNode } from 'react';
import s from './Spinner.module.css';

/** Props for `<Spinner>`. */
export interface SpinnerProps {
  /** Width and height in px. Default 14. */
  size?: number;
  /** Class on the wrapping `<span>`. */
  className?: string;
}

/** A turning arc in the text color, for work under way. Decorative: whatever waits says so itself, with `aria-busy` or
 *  text. Still under reduced motion. */
export function Spinner({ size = 14, className }: SpinnerProps): ReactNode {
  return (
    <span className={className ? `${s.spinner} ${className}` : s.spinner} aria-hidden="true">
      <svg viewBox="0 0 16 16" width={size} height={size}>
        <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" strokeOpacity="0.25" />
        <path d="M 8 2 A 6 6 0 0 1 14 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </span>
  );
}
