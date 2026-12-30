import { useLayoutEffect, type RefObject } from 'react';
import { flushSync } from 'react-dom';

const published = new WeakMap<Element, Set<string>>();
const paintOnly = new Set(['transform', 'translate', 'rotate', 'scale', 'opacity']);

export function noteFitProperty(el: Element, property: string): void {
  let properties = published.get(el);
  if (!properties) {
    properties = new Set();
    published.set(el, properties);
  }
  properties.add(property);
}

function changesFitSize(record: MutationRecord): boolean {
  if (record.type !== 'attributes' || record.attributeName !== 'style') return true;
  const el = record.target as HTMLElement | SVGElement;
  const before = el.ownerDocument.createElement('div').style;
  before.cssText = record.oldValue ?? '';
  const after = el.style;
  if (!after) return false;
  const properties = new Set([...Array.from(before), ...Array.from(after)]);
  return [...properties].some((name) =>
    name !== '--fit-natural' && !paintOnly.has(name) && !published.get(el)?.has(name)
    && (before.getPropertyValue(name) !== after.getPropertyValue(name)
      || before.getPropertyPriority(name) !== after.getPropertyPriority(name)));
}


export function useFitMutations(
  el: HTMLElement | null,
  depth: number,
  mutationsRef: RefObject<MutationObserver | null>,
  moves: RefObject<((record: MutationRecord) => boolean) | undefined>,
  refit: (el: HTMLElement) => void,
): void {
  useLayoutEffect(() => {
    if (!el || depth < 1) return;
    const observer = new MutationObserver((records) => {
      const moved = moves.current;
      if (!records.some((record) => changesFitSize(record) && !moved?.(record))) return;
      flushSync(() => refit(el));
    });
    observer.observe(el, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ['hidden', 'class', 'style'],
      attributeOldValue: true,
    });
    mutationsRef.current = observer;
    return () => {
      observer.disconnect();
      mutationsRef.current = null;
    };
  }, [el, depth, refit, moves, mutationsRef]);
}
