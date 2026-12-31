import { useEffect } from 'react';
import { subscribeLateContent } from './lateContent';

/** Repaint whenever something a frame could not draw becomes drawable: see {@link subscribeLateContent}. */
export function useLateContentRedraw(requestRedraw: () => void): void {
  useEffect(() => subscribeLateContent(requestRedraw), [requestRedraw]);
}
