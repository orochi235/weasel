import { watchResize } from '@weasel-js/react';

/** Calls `changed` whenever `el` or a child of it resizes, and whenever anything inside it changes. Answers what stops it. */
export function watchContent(el: Element, changed: () => void): () => void {
  const unwatchOwn = watchResize(el, changed);
  let unwatchChildren = watchResize(el.children, changed, { box: 'border-box' });
  // Content deeper down can spill past a child whose box stays put, so any change below counts.
  const below = new MutationObserver((records) => {
    if (records.some((record) => record.target === el && record.type === 'childList')) {
      unwatchChildren();
      unwatchChildren = watchResize(el.children, changed, { box: 'border-box' });
    }
    changed();
  });
  below.observe(el, { childList: true, subtree: true, attributes: true, characterData: true });
  return () => {
    below.disconnect();
    unwatchOwn();
    unwatchChildren();
  };
}
