import { OVERLAY_FACE_STATUS } from '../editing/editOverlay';

/** Wait until the host's editable overlay has settled in its requested faces, and answer the one it holds then. */
export async function overlayReady(host: HTMLElement): Promise<HTMLElement> {
  const view = host.ownerDocument.defaultView!;
  const frame = () => new Promise((resolve) => view.requestAnimationFrame(resolve));
  const selector = `[contenteditable="true"][${OVERLAY_FACE_STATUS}]`;
  for (let i = 0; i <= 60; i++) {
    const overlay = host.querySelector<HTMLElement>(selector);
    if (overlay) {
      if (overlay.getAttribute(OVERLAY_FACE_STATUS) !== 'loaded') {
        throw new Error('the edit overlay opened without confirming its faces loaded');
      }
      await frame();
      await frame();
      if (host.querySelector(selector) === overlay) return overlay;
    } else if (i < 60) await frame();
  }
  throw new Error('the edit overlay never settled its face hold');
}
