import { type RefObject, useCallback, useRef, useState } from 'react';

/** The lab body's class, which `<LabSurface>` gives the element its trials and overlays sit in. */
export const LAB_BODY_CLASS = 'lk-lab__body';

/** The lab body holding `el`, or null outside a lab. */
export function labBodyOf(el: Element | null | undefined): HTMLElement | null {
  return el?.closest<HTMLElement>(`.${LAB_BODY_CLASS}`) ?? null;
}

/** What {@link useLabBodyMarker} gives an overlay contribution. */
export interface LabBodyMarker {
  /** The lab body the marker sits in, once found. */
  body: HTMLElement | null;
  /** The same, for code that reads it outside a render. */
  bodyRef: RefObject<HTMLElement | null>;
  /** The ref for a hidden marker element the contribution renders, which finds the body around it. */
  attachMarker: (el: HTMLElement | null) => void;
}

/** The lab body an overlay contribution renders in, found from a marker element of its own. */
export function useLabBodyMarker(): LabBodyMarker {
  const [body, setBody] = useState<HTMLElement | null>(null);
  const bodyRef = useRef<HTMLElement | null>(null);
  const attachMarker = useCallback((el: HTMLElement | null) => {
    const found = labBodyOf(el);
    bodyRef.current = found;
    setBody(found);
  }, []);
  return { body, bodyRef, attachMarker };
}
