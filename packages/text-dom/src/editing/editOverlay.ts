/** The overlay one edit opens: built, seeded with the node's text, mounted, placed over the node, and focused. */
import type { ResolvedTextStyle, StyledRun } from '@weasel-js/text';
import type { ScreenLength } from '@weasel-js/paint';
import { timerScheduler } from '@weasel-js/ui-input';
import { domToRuns } from '../domText/domRuns';
import { seedDraft, type EditDraft } from '../textEntry/overlayDraft';
import { holdForFaces, installSelectionStyle, moveCaret } from './overlayOpen';
import { mountOverlayBoxes, placeOverlay, type OverlayBoxes } from '../overlayBox/overlayPlace';
import { applyOverlayStyle } from '../overlayBox/overlayStyle';
import type { TextEditClipRect, TextEditScreenPose, TextEditSelection } from '../textEditTypes';

export const OVERLAY_FACE_STATUS = 'data-weasel-edit-face-status';

let OVERLAY_SEQ = 0;

/** What an edit opens on: the node's text and runs, and its resolved style. */
export interface EditedNode {
  readonly text: string;
  readonly runs: readonly StyledRun[] | undefined;
  readonly style: ResolvedTextStyle;
  /** An edit already open in another container: its overlay's content and its draft, which the new overlay takes
   *  over in place of the node's text. */
  readonly carried?: { readonly content: DocumentFragment; readonly draft: EditDraft; readonly hadFocus: boolean };
}

/** Where the node is on screen now, and the style the edit holds it in, read each time the overlay is placed. */
export interface EditedFrame {
  pose(): TextEditScreenPose | null;
  clip(): TextEditClipRect | null;
  style(): ResolvedTextStyle;
  /** The node's `letterSpacing` as written, whose `{ px }` resolving the style loses. */
  tracking?(): ScreenLength | undefined;
}

export interface EditOverlay {
  readonly overlay: HTMLDivElement;
  readonly boxes: OverlayBoxes;
  readonly draft: EditDraft;
  /** Put the overlay over the node where `frame` says it is now. */
  place(): void;
  /** Focus the overlay and put its caret where `caret` says, scrolled into view. */
  moveCaret(caret: number | 'all' | 'end'): void;
  /** Take the overlay and everything it installed down. */
  remove(): void;
}

/**
 * Open an overlay on `node` in `container`, placed where `frame` says, with `caret` selected. It stays hidden for up
 * to `holdFor` ms while the faces it shows load, and is measured again once they have.
 */
export function openEditOverlay(
  container: HTMLElement,
  node: EditedNode,
  frame: EditedFrame,
  holdFor: number,
  caret: number | 'all' | 'end' | TextEditSelection,
): EditOverlay {
  const { style } = node;
  const overlay = container.ownerDocument.createElement('div');
  const overlayClass = `weasel-text-edit-${++OVERLAY_SEQ}`;
  overlay.classList.add(overlayClass);
  overlay.setAttribute('contenteditable', 'true');
  overlay.spellcheck = false;
  const draft = node.carried ? node.carried.draft : seedDraft(overlay, node.text, node.runs, style);
  if (node.carried) {
    overlay.append(node.carried.content);
    draft.holder.adopt(overlay);
  }
  applyOverlayStyle(overlay, style);
  // Carried content names faces only the document it came from may hold, so asking loads them in this one, held for or not.
  const loading = holdFor > 0 || node.carried
    ? holdForFaces(style, node.carried ? domToRuns(overlay) : node.runs ?? [], container.ownerDocument, node.text)
    : null;
  const hold = holdFor > 0 && loading !== 'fallback' ? loading : null;
  if (!hold) overlay.setAttribute(OVERLAY_FACE_STATUS, holdFor <= 0 ? 'unverified' : loading === 'fallback' ? loading : 'loaded');
  if (hold) overlay.style.opacity = '0';
  const styleEl = installSelectionStyle(container, overlayClass, style);
  const boxes = mountOverlayBoxes(container, overlay);

  let released: 'loaded' | 'fallback' | null = null;
  const place = () => {
    placeOverlay(overlay, boxes, frame.pose(), frame.clip(), frame.style(), frame.tracking?.());
    if (released !== null) {
      overlay.style.opacity = '';
      overlay.setAttribute(OVERLAY_FACE_STATUS, released);
      released = null;
    }
  };
  try {
    place();
  } catch (error) {
    boxes.remove();
    styleEl?.remove();
    if (node.carried) node.carried.content.append(...overlay.childNodes);
    throw error;
  }
  // Measured again on release: the first `place` ran in the fallback face.
  let held = hold !== null;
  const onLoad: { current: ((status: 'loaded' | 'fallback') => void) | null } = { current: null };
  const release = (status: 'loaded' | 'fallback') => {
    if (!held) return;
    held = false;
    onLoad.current = null;
    cancelHold();
    released = status;
    place();
  };
  const cancelHold = held ? timerScheduler.set(() => release('fallback'), holdFor) : () => {};
  if (hold) {
    onLoad.current = release;
    releaseOnLoad(hold, onLoad);
  }

  if (!node.carried || node.carried.hadFocus) {
    moveCaret(overlay, caret, boxes.scroller.focus);
  }

  return {
    overlay, boxes, draft, place,
    moveCaret(to) {
      moveCaret(overlay, to, boxes.scroller.focus);
      boxes.scroller.revealExplicit();
    },
    remove() {
      held = false;
      onLoad.current = null;
      cancelHold();
      boxes.remove();
      styleEl?.remove();
    },
  };
}

/** Run `onLoad`'s callback once `hold` settles. Made apart from the overlay's scope, so a load that stalls holds only
 *  the box, which the overlay empties when its hold ends, and not the overlay. */
function releaseOnLoad(hold: Promise<'loaded' | 'fallback'>, onLoad: { readonly current: ((status: 'loaded' | 'fallback') => void) | null }): void {
  void hold.then((outcome) => onLoad.current?.(outcome));
}
