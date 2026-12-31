import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { type SceneCanvasApi } from '@weasel-js/core';
import { DRAG_THRESHOLD_PX, isPrimaryPress, pastDragThreshold, startCarry, type Carry } from '@weasel-js/routing';
import { isApplePlatform } from '@weasel-js/gestures';
import {
  EMPTY_TYPEAHEAD, rowKey, typeaheadSearching, typeaheadStep, type RowKeysShape,
} from '@weasel-js/ui-input';
import { LIST_ROLES, listMode } from '@weasel-js/ui-logic';
import { DragGhost } from '@weasel-js/ui/components/DragGhost';
import { STENCILS, STENCIL_TYPE, type Stencil } from '../27-clipboard/stencils';

/** What the palette is to assistive tech. Its cells answer a press and select nothing, which the kit's own lists read
 *  as a grid: here one row, the strip, of a cell for each stencil. */
const ROLES = LIST_ROLES[listMode({ activatable: true })];
/** The keys a cell answers past Tab: the arrows along the strip with Home and End, Enter and Space, and typed text. */
const KEYS: RowKeysShape<Stencil> = { orientation: 'horizontal', activate: true, typeahead: true };

/** A stencil's box as a picture: beside its name on the palette, and at a box's size as the ghost of a carry. */
function StencilFace({ stencil }: { stencil: Stencil }) {
  return (
    <svg className="stoat-stencil-face" viewBox="0 0 120 80" aria-hidden="true">
      <rect x="1" y="1" width="118" height="78" rx="10" fill={stencil.fill} stroke={stencil.stroke} strokeWidth="2" />
    </svg>
  );
}

/** One carry in flight, as its ghost draws it: the stencil, the cell it left, and the pointer in client space. */
interface Ghost {
  stencil: Stencil;
  from: Element;
  at: { left: number; top: number };
}

/** Whether a client point is inside an element's box. */
function within(el: Element, at: { clientX: number; clientY: number }): boolean {
  const box = el.getBoundingClientRect();
  return at.clientX >= box.left && at.clientX <= box.right && at.clientY >= box.top && at.clientY <= box.bottom;
}

/** Stoat's stencils, as a strip of cells built by hand on the kit's headless functions: one cell is in the tab order,
 *  and `rowKey` says what each key on it does. A press on a cell starts a carry: the press stays captured to the cell,
 *  and each canvas the pointer comes over hears the carry as a gesture. A press let go on its cell before it carried,
 *  Enter, Space, or a click no pointer made hands the main canvas the stencil as content instead. */
export function StencilPalette({ canvas }: { canvas: SceneCanvasApi | null }) {
  // By pointer, so two fingers carrying at once each move their own ghost.
  const [ghosts, setGhosts] = useState<ReadonlyMap<number, Ghost>>(new Map());
  const setGhost = (pointerId: number, ghost: Ghost | null) => setGhosts((all) => {
    const next = new Map(all);
    if (ghost) next.set(pointerId, ghost);
    else next.delete(pointerId);
    return next;
  });
  // A carry that outlived the palette would still drop its stencil, so unmounting cancels any still open.
  const live = useRef(new Set<Carry>());
  useEffect(() => {
    const open = live.current;
    return () => {
      for (const carry of [...open]) carry.cancel();
    };
  }, []);

  // The cell Tab lands on, which the keys move: the roving highlight.
  const [at, setAt] = useState(0);
  const cells = useRef<(HTMLElement | null)[]>([]);
  // What has been typed so far, and when: the state the typeahead functions are handed and hand back.
  const typed = useRef(EMPTY_TYPEAHEAD);
  const add = (stencil: Stencil) => canvas?.ingest([{ kind: 'string', mime: STENCIL_TYPE, text: stencil.id }]);

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLElement>) => {
    const now = e.timeStamp;
    // The strip runs the way its text does, so under `dir="rtl"` Left is forward.
    const dir = getComputedStyle(e.currentTarget).direction === 'rtl' ? 'rtl' : 'ltr';
    const act = rowKey(STENCILS, i, e, { ...KEYS, dir }, typeaheadSearching(typed.current, now), isApplePlatform());
    if (act?.kind === 'move') {
      // Focusing the cell moves the tab stop to it, through `onFocus`.
      if (act.at !== null) cells.current[act.at]?.focus();
    } else if (act?.kind === 'activate') {
      // A held key repeats its keydown; only the first press adds a box.
      if (!e.repeat) add(STENCILS[i]);
    } else if (act?.kind === 'type') {
      const step = typeaheadStep(STENCILS, i, typed.current, e.key, now, { label: (stencil) => stencil.label });
      // A letter that finds no cell is still the page's to use, unless it came mid-search, and a key handed back to
      // the page starts no search of the palette's.
      if (step.hit === null && !act.held) return;
      typed.current = step.buffer;
      if (step.hit !== null) cells.current[step.hit]?.focus();
    } else {
      return;
    }
    e.preventDefault();
  };

  const press = (stencil: Stencil, e: ReactPointerEvent<HTMLElement>) => {
    if (!isPrimaryPress(e)) return;
    const from = e.currentTarget;
    const origin = { clientX: e.clientX, clientY: e.clientY };
    const pointer = e.pointerId;
    // Until the pointer has moved this far the press is still a click, and no canvas hears of it.
    let carried = false;
    const done = () => {
      live.current.delete(carry);
      setGhost(pointer, null);
    };
    // The press is settled here, from its own carry, and only once: the click the browser raises after it is left
    // alone (`onClick` below), so no press needs to swallow one, and none can swallow another pointer's.
    const carry: Carry = startCarry(from, e, { type: STENCIL_TYPE, value: stencil.id }, {
      onMove: (move) => {
        carried ||= pastDragThreshold(origin, move, DRAG_THRESHOLD_PX);
        if (carried) setGhost(pointer, { stencil, from, at: { left: move.clientX, top: move.clientY } });
      },
      onEnd: ({ event }) => {
        carried ||= pastDragThreshold(origin, event, DRAG_THRESHOLD_PX);
        done();
        // A press that never became a carry, let go on the cell it began on, is that cell's click. The release's target
        // is the capturing cell wherever it was let go, so its point decides.
        if (!carried && within(from, event)) add(stencil);
      },
      // Escape, a lost pointer, or the window losing focus. Any canvas the carry was over has heard it leave, and the
      // release still to come adds nothing.
      onCancel: done,
    }, { slop: DRAG_THRESHOLD_PX });
    live.current.add(carry);
  };

  return (
    <div className="stoat-stencils" role={ROLES.container} aria-label="Stencils">
      {/* One row, the strip: Left and Right move along it, and Up and Down have nowhere to go. */}
      <div className="stoat-stencil-row" role={ROLES.row}>
        {STENCILS.map((stencil, i) => (
          <div
            key={stencil.id}
            role="gridcell"
            className="stoat-stencil"
            tabIndex={i === at ? 0 : -1}
            ref={(el) => { cells.current[i] = el; }}
            onFocus={() => setAt(i)}
            onKeyDown={(e) => onKeyDown(i, e)}
            onPointerDown={(e) => press(stencil, e)}
            // A pointer's press settles itself, above; a click no press made, as assistive tech sends, adds here.
            onClick={(e) => { if (e.detail === 0) add(stencil); }}
          >
            <StencilFace stencil={stencil} />
            {stencil.label}
          </div>
        ))}
      </div>
      {/* The kit's ghost, one for each carry: a portal that follows the client point it is given and never takes the
          pointer, so the canvas under it is still what the carry is over. */}
      {[...ghosts].map(([pointer, ghost]) => (
        <DragGhost key={pointer} at={ghost.at} from={ghost.from} centered bare>
          <span className="stoat-stencil-ghost"><StencilFace stencil={ghost.stencil} /></span>
        </DragGhost>
      ))}
    </div>
  );
}
