import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createClaims } from '@weasel-js/registry';

/** What a field's label points at, and what the control inside tells it. */
export interface LabelTarget {
  /** The id of the control's element, or `null` when the label should point at nothing. */
  target: string | null;
  /** Whether a `<label>` may name that element by `for`. Taken to be until one that is not has mounted. */
  labelable: boolean;
  /** For the label's element, whatever it is drawn as. */
  labelRef: (el: HTMLElement | null) => void;
  /** Moves `target` to the latest claim still standing, from the id the field hands its control. */
  claim: (id: string | null) => () => void;
  /** Has the label read its target's element again. */
  arrived: () => void;
}

const LABELABLE = new Set(['button', 'input', 'meter', 'output', 'progress', 'select', 'textarea']);

/** Whether HTML lets a `<label>` name `el`: a form control that is not hidden, or a form-associated custom element. */
function isLabelable(el: Element): boolean {
  if (LABELABLE.has(el.localName)) return (el as HTMLInputElement).type !== 'hidden';
  return el.localName.includes('-') && (el.constructor as { formAssociated?: unknown }).formAssociated === true;
}

/** The element of the id `target` in the tree `from` is in: its document or shadow root, or a detached subtree. */
export function targetOf(from: Element, target: string): HTMLElement | null {
  const root = from.getRootNode();
  if ('getElementById' in root) return (root as Document | ShadowRoot | DocumentFragment).getElementById(target);
  return (root as Element).querySelector<HTMLElement>(`[id="${target.replace(/["\\]/g, '\\$&')}"]`);
}

/** A field's {@link LabelTarget}, `fallback` the id it hands its control. */
export function useLabelTarget(fallback: string): LabelTarget {
  const [slot] = useState(() => createClaims<string | null>());
  const claim = useCallback((id: string | null) => slot.claim(id).release, [slot]);
  const claims = useSyncExternalStore(slot.subscribe, slot.all, slot.all);
  const target = claims.length > 0 ? claims.at(-1)! : fallback;

  const label = useRef<HTMLElement | null>(null);
  const labelRef = useCallback((el: HTMLElement | null) => { label.current = el; }, []);
  const [labelable, setLabelable] = useState(true);
  const arrived = useCallback(() => {
    const el = label.current && target !== null ? targetOf(label.current, target) : null;
    if (el) setLabelable(isLabelable(el));
  }, [target]);
  // Each render: the field's own may have swapped the control's element for another kind.
  useLayoutEffect(arrived);
  return { target, labelable, labelRef, claim, arrived };
}
