import { type RefObject, useCallback, useSyncExternalStore } from 'react';

/** The text of the `<label>`s naming `input`, less what is drawn in `frame`: a label wrapped around the field holds
 *  the field's own buttons too. */
function labelText(input: HTMLInputElement, frame: Element | null): string {
  const words: string[] = [];
  for (const label of input.labels ?? []) {
    const texts = label.ownerDocument.createTreeWalker(label, 4 /* NodeFilter.SHOW_TEXT */);
    while (texts.nextNode()) {
      if (!frame?.contains(texts.currentNode)) words.push(texts.currentNode.nodeValue ?? '');
    }
    words.push(' ');
  }
  return words.join('').replace(/\s+/g, ' ').trim();
}

/** What the `<label>`s of `input` read, less anything in the input's own parent, followed as they change; empty while
 *  not `wanted`, as for an input something else names. */
export function useNativeLabel(input: RefObject<HTMLInputElement | null>, wanted: boolean): string {
  const subscribe = useCallback((changed: () => void) => {
    const labels = wanted ? [...(input.current?.labels ?? [])] : [];
    if (labels.length === 0) return () => {};
    const watch = new MutationObserver(changed);
    for (const label of labels) watch.observe(label, { childList: true, characterData: true, subtree: true });
    return () => watch.disconnect();
  }, [input, wanted]);
  const read = (): string => (wanted && input.current ? labelText(input.current, input.current.parentElement) : '');
  return useSyncExternalStore(subscribe, read, () => '');
}
