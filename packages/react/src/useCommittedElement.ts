import { useState, type RefObject } from 'react';
import { useElementTracking } from './useElementTracking';

/**
 * `ref`'s element as of the last commit, null before the first. Effects keyed on it follow a new element rendered
 * under the same ref, or one mounted later behind it, which effects keyed on the ref object itself never see. A new
 * element costs one extra render. Child-only commits are detected through DOM mutations in known roots.
 * A ref assignment without a DOM mutation waits for an owner commit, as does an initial target in an unknown document.
 */
export function useCommittedElement<T extends Element>(ref: RefObject<T | null>): T | null {
  const [el, setEl] = useState<T | null>(null);
  useElementTracking(ref, () => setEl(ref.current));
  return el;
}
