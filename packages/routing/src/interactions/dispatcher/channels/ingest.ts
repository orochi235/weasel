/**
 * External-content ingestion: an OS drop on the canvas.
 * Items are materialized during the event, since a DataTransfer is only live
 * on the event stack; dispatch happens when materialization resolves.
 */
import { captureDrop, itemTypesFromDataTransfer } from '../../../ingestion/ingestItems';
import { isNode, type CarriedItem, type IngestItem } from '@weasel-js/gestures';
import { createPart } from '@weasel-js/registry';
import { eventTaken, takeEvent, type DispatchCore, type SavedRoute } from '../dispatchCore';
import type { InputEvent } from '../matcher';
import { dropPreview } from './dropPreview';
import { inSavedView } from './inView';

/** Toggled on the canvas while an OS drag hovers it; consumers style it. */
export const DROPOVER_CLASS = 'weasel-dropover';

// The ingest channels showing the class on each element: two dispatchers can share one, and either may take the drag.
const showingOn = createPart((_el: Element): Set<object> => new Set());

/** Show or withdraw `owner`'s drop-over on `el`, which wears the class while any channel shows it. */
function showDropOver(el: Element | null, owner: object, on: boolean): void {
  if (!el) return;
  const owners = showingOn(el);
  if (on) owners.add(owner);
  else owners.delete(owner);
  el.classList.toggle(DROPOVER_CLASS, owners.size > 0);
}

function allowsCopy(dt: DataTransfer): boolean {
  const effect = dt.effectAllowed;
  return effect === undefined || effect === 'uninitialized' || effect === 'all'
    || effect === 'copy' || effect === 'copyLink' || effect === 'copyMove';
}

export function ingestInput(core: DispatchCore): {
  onDragOver: (e: DragEvent) => void;
  onDragEnter: (e: DragEvent) => void;
  onDragLeave: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
  /** Take down a drag's preview and drop-over, for teardown. */
  end: () => void;
} {
  const { canvas, routeAt, toWorld, dispatch } = core;
  const preview = dropPreview();
  const self = {};
  const dropOver = (on: boolean): void => { showDropOver(canvas, self, on); };

  // Routes to the point, so the routed view is the one under the drag after.
  const resolveDrag = (e: DragEvent, items: readonly CarriedItem[]) => {
    routeAt(null, e.clientX, e.clientY);
    const w = toWorld(e.clientX, e.clientY);
    if (!w) return null;
    const event: Extract<InputEvent, { kind: 'drop' }> = {
      kind: 'drop', items,
      x: w.x, y: w.y, clientX: e.clientX, clientY: e.clientY,
      altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey,
    };
    const ctx = core.ctxNow();
    // A drag carrying nothing the kit reads is no drop's, though a binding naming no types would match it.
    const winner = items.length > 0 ? core.dispatcherNow().resolveOnly(event, ctx) : null;
    return { event, winner, ctx };
  };

  // Run for dragenter too: cancelling dragenter (WHATWG)
  // guarantees the element stays the active drop target and shows the copy
  // cursor on entry rather than waiting for the first dragover tick.
  const onDragOver = (e: DragEvent) => {
    const dt = e.dataTransfer;
    // A surface nested in this one took the drag; it is the drop target, not this one.
    if (!dt || !allowsCopy(dt) || eventTaken(e)) { dropOver(false); preview.end(); return; }
    const drag = resolveDrag(e, itemTypesFromDataTransfer(dt));
    const winner = drag?.winner ?? null;
    dropOver(winner !== null);
    // Left alone, a drag no binding would take stays the page's: no copy
    // cursor, and no `drop` event here to swallow.
    if (!drag || !winner) { preview.end(); return; }
    const { event, ctx } = drag;
    takeEvent(e);
    preview.show(event, winner, ctx);
    e.preventDefault();
    dt.dropEffect = 'copy';
  };

  // Enters less leaves, across the element and its children: some engines give
  // `dragleave` a null `relatedTarget` as a drag crosses onto a child.
  let depth = 0;
  const leaveAll = () => {
    depth = 0;
    dropOver(false);
    preview.end();
  };

  const onDragEnter = (e: DragEvent) => {
    depth++;
    onDragOver(e);
  };

  const onDragLeave = (e: DragEvent) => {
    depth = Math.max(0, depth - 1);
    // A drag moving onto one of the element's own children has not left it.
    if (depth > 0 || (isNode(e.relatedTarget) && canvas?.contains(e.relatedTarget))) return;
    leaveAll();
  };

  // No stopPropagation: handled-ness is only known after the async
  // materialization microtask, so a conditional stop (wheel-style) is
  // impossible; an unconditional one would swallow drops the kit doesn't
  // dispatch. A surface around this one leaves a drop taken here instead.
  const onDrop = (e: DragEvent) => {
    leaveAll();
    const dt = e.dataTransfer;
    // A browser never delivers a drop whose source allows nothing, so `none` here is a DataTransfer built by script,
    // which starts out that way.
    if (!dt || !(allowsCopy(dt) || dt.effectAllowed === 'none') || eventTaken(e)) return;
    const failed = (err: unknown) => { console.error('weasel dispatcher: a drop failed', err); };
    let read: Promise<IngestItem[]>;
    let dropView: SavedRoute;
    let landed: Extract<InputEvent, { kind: 'drop' }>;
    try {
      const drop = captureDrop(dt);
      const drag = resolveDrag(e, drop.items);
      if (drag && !drag.winner) return;
      e.preventDefault();
      // Dropped where it maps to nothing: it lands nowhere, but the browser must not open it in place of the page.
      if (!drag) return;
      const { event } = drag;
      takeEvent(e);
      dropView = core.saveRoute();
      landed = event;
      read = drop.read();
    } catch (err) {
      failed(err);
      return;
    }
    void read.then((items) => {
      if (core.disposed() || items.length === 0) return;
      // The routed view is whatever moved under the cursor since; the drop
      // runs on the one it landed in, dispatcher and context both.
      inSavedView(core, dropView, (closed) => {
        // A view closed meanwhile takes the drop with it: its point means nothing to another.
        if (!closed) dispatch({ ...landed, items });
      });
    }).catch(failed);
  };

  return { onDragOver, onDragEnter, onDragLeave, onDrop, end: leaveAll };
}
