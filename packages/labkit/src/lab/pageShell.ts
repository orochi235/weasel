import { createHolds } from '@weasel-js/registry';
import { useLayoutEffect, useState } from 'react';

const PAGE = 'data-lk-body-page';
const pageMargins = createHolds<HTMLElement>((body) => {
  const doc = body.ownerDocument;
  const style = doc.createElement('style');
  style.textContent = `body[${PAGE}][${PAGE}] { margin: 0; }`;
  doc.head.append(style);
  body.setAttribute(PAGE, '');
  return () => {
    body.removeAttribute(PAGE);
    style.remove();
  };
});

export function usePageMargin(el: HTMLElement | null, page: boolean): void {
  const body = el?.ownerDocument.body;
  useLayoutEffect(() => (body && page ? pageMargins.hold(body) : undefined), [body, page]);
}

const px = (value: string): number => Number.parseFloat(value) || 0;

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1;

/** Whether `el` is its document's page: as tall as its window and as wide as the body's content box. */
function fillsPage(el: HTMLElement): boolean {
  const doc = el.ownerDocument;
  const win = doc.defaultView;
  const body = doc.body;
  if (!win || !body || el.offsetHeight <= 0) return false;
  const style = win.getComputedStyle(body);
  const box = body.getBoundingClientRect();
  const shell = el.getBoundingClientRect();
  return (
    near(shell.height, win.innerHeight) &&
    near(shell.left, box.left + body.clientLeft + px(style.paddingLeft)) &&
    near(shell.right, box.left + body.clientLeft + body.clientWidth - px(style.paddingRight)) &&
    near(shell.top, box.top + body.clientTop + px(style.paddingTop)) &&
    near(shell.bottom, box.top + body.clientTop + body.clientHeight - px(style.paddingBottom))
  );
}

/** Whether `el`, while `on`, is its document's page ({@link fillsPage}), kept current as it, the body or the window
 *  resizes. */
export function usePageShell(el: HTMLElement | null, on: boolean): boolean {
  const [page, setPage] = useState(false);
  useLayoutEffect(() => {
    if (!el || !on) return;
    // The shell's own window, which need not be this script's.
    const win = el.ownerDocument.defaultView;
    const measure = () => setPage(fillsPage(el));
    measure();
    // Becoming the page moves the body's margin, which resizes everything under it: judged inside the observer's
    // delivery, that resize would land in the same delivery and leave its notifications undelivered. So a resize is
    // judged in a task of its own, after the delivery ends.
    let pending: ReturnType<typeof setTimeout> | undefined;
    const later = () => {
      if (pending === undefined)
        pending = setTimeout(() => {
          pending = undefined;
          measure();
        }, 0);
    };
    const observer = win?.ResizeObserver ? new win.ResizeObserver(later) : null;
    observer?.observe(el);
    observer?.observe(el.ownerDocument.body);
    const mutations = win?.MutationObserver
      ? new win.MutationObserver((changes) => {
          if (changes.some(({ target }) => !el.contains(target))) later();
        })
      : null;
    const changes = { childList: true, subtree: true, characterData: true };
    mutations?.observe(el.ownerDocument.body, changes);
    const tree = el.getRootNode();
    if (tree !== el.ownerDocument) mutations?.observe(tree, changes);
    win?.addEventListener('resize', later);
    return () => {
      observer?.disconnect();
      mutations?.disconnect();
      win?.removeEventListener('resize', later);
      clearTimeout(pending);
    };
  }, [el, on]);
  return on && page;
}
