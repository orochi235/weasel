import { createEmitter, createPart } from '@weasel-js/registry';

const styleChangesFor = createPart((el: Element) => {
  const changed = createEmitter();
  const Observer = el.ownerDocument.defaultView?.MutationObserver;
  const observer = Observer && new Observer(() => changed.emit());
  return (read: () => void): (() => void) => {
    if (changed.size === 0) {
      for (let at: Element | null = el; at !== null; at = at.parentElement) observer?.observe(at, { attributes: true });
    }
    const stop = changed.subscribe(read);
    return () => {
      stop();
      if (changed.size === 0) observer?.disconnect();
    };
  };
});

/** Subscribe to attribute changes on the element and its ancestors. */
export function watchStyled(el: Element, read: () => void): () => void {
  return styleChangesFor(el)(read);
}
