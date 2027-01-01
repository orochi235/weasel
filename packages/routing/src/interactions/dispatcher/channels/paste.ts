/** The paste channel: clipboard content pasted while this dispatcher holds the keys. */
import { itemsFromClipboardData } from '../../../ingestion/ingestItems';
import { focusedElementOf, inModalOver, pressedElementOf } from '@weasel-js/gestures';
import { isEditableTarget } from '../../keyHelpers';
import { takeEvent, type DispatchCore } from '../dispatchCore';
import { passOn, type TakePaste } from './keyPeers';

/** Whether `e` is a paste on the page this surface may handle: unclaimed, and not typed into a field or a modal. */
function pageOffers(core: Pick<DispatchCore, 'canvas'>, e: ClipboardEvent): boolean {
  // Text-editing surfaces (inputs, the text-edit overlay) own their own
  // paste — never steal it for scene ingestion.
  const origin = pressedElementOf(e);
  return !e.defaultPrevented && !isEditableTarget(origin) && !inModalOver(focusedElementOf(origin), core.canvas);
}

/**
 * The paste listener of a dispatcher holding the keys with its own ingest channel off: it hands each paste
 * to the other dispatchers on its surface, as one that binds no paste would.
 */
export function pasteRelay(core: Pick<DispatchCore, 'canvas' | 'holdsKeys'>): (e: ClipboardEvent) => void {
  return (e) => {
    if (core.canvas && pageOffers(core, e) && core.holdsKeys()) passOn(core.canvas, 'paste', undefined, e);
  };
}

export function pasteInput(core: DispatchCore, atLastPoint: <T>(run: () => T) => T): { onPaste: (e: ClipboardEvent) => void; take: TakePaste } {
  const considered = new WeakSet<Event>();

  const onPaste = (e: ClipboardEvent): void => {
    if (!pageOffers(core, e)) return;
    // Every dispatcher hears paste on window; only the one holding the keys acts.
    if (!core.holdsKeys()) return;
    if (consider(e) && core.canvas) passOn(core.canvas, 'paste', take, e);
  };

  const take: TakePaste = (e) => {
    consider(e);
    return 'had';
  };

  const consider = (e: ClipboardEvent): boolean => {
    if (considered.has(e)) return false;
    considered.add(e);
    atLastPoint(() => { dispatchPaste(e); });
    return true;
  };

  const dispatchPaste = (e: ClipboardEvent): void => {
    const cd = e.clipboardData;
    if (!cd) return;
    const items = itemsFromClipboardData(cd);
    if (items.length === 0) return;
    // Wheel's shape: dispatch first, suppress the default only when a
    // binding claimed it. Clipboard items materialize synchronously, so
    // unlike a drop the result is known while `preventDefault` is still
    // honored — and a paste no binding wanted stays the page's to handle.
    const result = core.dispatch({
      kind: 'paste', items,
      // ClipboardEvent carries no modifier state.
      altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    });
    if (result === 'handled') {
      takeEvent(e);
      e.preventDefault();
    }
  };

  return { onPaste, take };
}
