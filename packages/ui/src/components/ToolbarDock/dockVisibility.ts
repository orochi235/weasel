import { isElement } from '@weasel-js/gestures';

export const DOCK_HOST = 'data-dock-host';
const UNDRAWN = 'data-dock-undrawn';

/** Whether the portal has any layout boxes. The host itself uses display: contents. */
function hostDraws(host: Element): boolean {
  if (!host.firstChild) return false;
  const document = host.ownerDocument;
  if (!document.documentElement.getClientRects().length) return true;
  const contents = document.createRange();
  contents.selectNodeContents(host);
  return contents.getClientRects().length > 0;
}

/** A held slot has a spacer. Every other slot draws only what its portal host draws. */
export function isDrawn(slot: Element): boolean {
  const child = slot.firstChild;
  return child !== null && !(isElement(child) && child.hasAttribute(DOCK_HOST) && !hostDraws(child));
}

/** Keep undrawn content measurable so it can rejoin the layout when shown. */
export function observeDockHost(host: HTMLElement): () => void {
  const view = host.ownerDocument.defaultView;
  const update = () => host.toggleAttribute(UNDRAWN, !hostDraws(host));
  const resize = view?.ResizeObserver && new view.ResizeObserver(update);
  const observeContents = () => {
    resize?.disconnect();
    // Bare text and an inline element report no size of their own, so the slot around them is watched for them. A box
    // that reports its own is not: one that grows as a deeper observer settles it would grow the slot too late in the
    // same delivery, which is a ResizeObserver loop.
    let unreported = false;
    const observeChildren = (parent: Element) => {
      for (const child of parent.childNodes) {
        if (!isElement(child)) {
          unreported ||= child.nodeType === child.TEXT_NODE && child.textContent?.trim() !== '';
          continue;
        }
        resize?.observe(child);
        const display = view?.getComputedStyle(child).display;
        if (display === 'contents') observeChildren(child);
        else unreported ||= display === 'inline' || display === 'none';
      }
    };
    if (resize) {
      observeChildren(host);
      if (unreported && host.parentElement) resize.observe(host.parentElement);
    }
    update();
  };
  const mutations = view && new view.MutationObserver((records) => {
    if (records.some((record) => record.target !== host || record.type !== 'attributes')) observeContents();
  });
  observeContents();
  mutations?.observe(host, { childList: true, characterData: true, attributes: true, subtree: true });
  return () => {
    mutations?.disconnect();
    resize?.disconnect();
  };
}
