import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  DRAG_THRESHOLD_PX, isPrimaryPress, pastDragThreshold, startCarry, type Carry, type SceneCanvasApi,
} from '@weasel-js/core';
import { isApplePlatform } from '@weasel-js/gestures';
import { openPointerSession, swallowNextClick, type PointerSession } from '@weasel-js/routing';
import {
  EMPTY_TYPEAHEAD, rowKey, typeaheadSearching, typeaheadStep, type RowKeysShape,
} from '@weasel-js/ui-input';
import { LIST_ROLES, listMode } from '@weasel-js/ui-logic';
import { DragGhost } from '@weasel-js/ui/components/DragGhost';
import { STENCILS, STENCIL_TYPE, type Stencil } from '../27-clipboard/stencils';

/** What the palette's rows are to assistive tech. Its rows answer a press and select nothing, which the kit's own
 *  lists read as a grid of rows. */
const ROLES = LIST_ROLES[listMode({ activatable: true })];
/** The keys a row answers past Tab: the arrows along the strip with Home and End, Enter and Space, and typed text. */
const KEYS: RowKeysShape<Stencil> = { orientation: 'horizontal', activate: true, typeahead: true };

/** A stencil's box as a picture: beside its name on the palette, and at a box's size as the ghost of a carry. */
function StencilFace({ stencil }: { stencil: Stencil }) {
  return (
    <svg className="stoat-stencil-face" viewBox="0 0 120 80" aria-hidden="true">
      <rect x="1" y="1" width="118" height="78" rx="10" fill={stencil.fill} stroke={stencil.stroke} strokeWidth="2" />
    </svg>
  );
}

/** A carry in flight, as its ghost draws it: the stencil, the row it left, and the pointer in client space. */
interface Ghost {
  stencil: Stencil;
  from: Element;
  at: { left: number; top: number };
}

const NO_GHOSTS: ReadonlyMap<number, Ghost> = new Map();

/** Stoat's stencils, as a strip of rows built by hand on the kit's headless functions: one row is in the tab order,
 *  and `rowKey` says what each key on it does. A press on a row starts a carry: the press stays captured to the row,
 *  and each canvas the pointer comes over hears the carry as a gesture. A click, Enter, or Space hands the main canvas
 *  the stencil as content instead. */
export function StencilPalette({ canvas }: { canvas: SceneCanvasApi | null }) {
  // By pointer, so two fingers carrying at once each move their own ghost.
  const [ghosts, setGhosts] = useState(NO_GHOSTS);
  const showGhost = (pointerId: number, ghost: Ghost) => setGhosts((all) => new Map(all).set(pointerId, ghost));
  const dropGhost = (pointerId: number) => setGhosts((all) => {
    if (!all.has(pointerId)) return all;
    const rest = new Map(all);
    rest.delete(pointerId);
    return rest;
  });
  // A carry that outlived the palette would still drop its stencil, so unmounting cancels any still open, and any
  // release an Escaped carry is still waiting on: the palette that would have clicked is gone.
  const live = useRef(new Set<Carry>());
  const releases = useRef(new Set<PointerSession>());
  useEffect(() => {
    const open = live.current;
    const waiting = releases.current;
    return () => {
      for (const carry of [...open]) carry.cancel();
      for (const session of [...waiting]) session.cancel();
    };
  }, []);

  // The row Tab lands on, which the keys move: the roving highlight.
  const [at, setAt] = useState(0);
  const cells = useRef<(HTMLElement | null)[]>([]);
  // What has been typed so far, and when: the state the typeahead functions are handed and hand back.
  const typed = useRef(EMPTY_TYPEAHEAD);
  const add = (stencil: Stencil) => canvas?.ingest([{ kind: 'string', mime: STENCIL_TYPE, text: stencil.id }]);

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLElement>) => {
    const now = e.timeStamp;
    // The strip runs the way the row is laid out, so in a right-to-left layout Left steps to the next stencil.
    const dir = getComputedStyle(e.currentTarget).direction === 'rtl' ? 'rtl' : 'ltr';
    const act = rowKey(STENCILS, i, e, { ...KEYS, dir }, typeaheadSearching(typed.current, now), isApplePlatform());
    if (act?.kind === 'move') {
      // Focusing the row moves the tab stop to it, through `onFocus`.
      if (act.at !== null) cells.current[act.at]?.focus();
    } else if (act?.kind === 'activate') {
      // A held key repeats its keydown; only the first press adds a box.
      if (!e.repeat) add(STENCILS[i]);
    } else if (act?.kind === 'type') {
      const step = typeaheadStep(STENCILS, i, typed.current, e.key, now, { label: (stencil) => stencil.label });
      typed.current = step.buffer;
      if (step.hit !== null) cells.current[step.hit]?.focus();
      // A letter that finds no row is still the page's to use, unless it came mid-search.
      else if (!act.held) return;
    } else {
      return;
    }
    e.preventDefault();
  };

  const press = (stencil: Stencil, e: ReactPointerEvent<HTMLElement>) => {
    if (!isPrimaryPress(e)) return;
    const from = e.currentTarget;
    const id = e.pointerId;
    const origin = { clientX: e.clientX, clientY: e.clientY };
    // Until the pointer has moved this far the press is still a click, and no canvas hears of it.
    let carried = false;
    const done = () => {
      live.current.delete(carry);
      dropGhost(id);
    };
    const carry: Carry = startCarry(from, e, { type: STENCIL_TYPE, value: stencil.id }, {
      onMove: (move) => {
        carried ||= pastDragThreshold(origin, move, DRAG_THRESHOLD_PX);
        if (carried) showGhost(id, { stencil, from, at: { left: move.clientX, top: move.clientY } });
      },
      onEnd: ({ event }) => {
        carried ||= pastDragThreshold(origin, event, DRAG_THRESHOLD_PX);
        done();
        // The release raises a click on the row the press began on, which would add a second box.
        if (carried) swallowNextClick(window);
      },
      // Escape, a lost pointer, or the window losing focus. Any canvas the carry was over has heard it leave.
      onCancel: (reason) => {
        done();
        // Both leave the pointer down, and its release over the row would still click it.
        if (reason === 'escape' || reason === 'blur') {
          const release: PointerSession = openPointerSession(from, e, {
            onEnd: () => { releases.current.delete(release); swallowNextClick(window); },
            onCancel: () => releases.current.delete(release),
          }, { capture: false, escape: false, blur: false });
          releases.current.add(release);
        }
      },
    }, { slop: DRAG_THRESHOLD_PX });
    live.current.add(carry);
  };

  return (
    <div className="stoat-stencils" role={ROLES.container} aria-label="Stencils">
      {STENCILS.map((stencil, i) => (
        <div key={stencil.id} role={ROLES.row}>
          <div
            role="gridcell"
            className="stoat-stencil"
            tabIndex={i === at ? 0 : -1}
            ref={(el) => { cells.current[i] = el; }}
            onFocus={() => setAt(i)}
            onKeyDown={(e) => onKeyDown(i, e)}
            onPointerDown={(e) => press(stencil, e)}
            onClick={() => add(stencil)}
          >
            <StencilFace stencil={stencil} />
            {stencil.label}
          </div>
        </div>
      ))}
      {/* The kit's ghost, one for each carry: a portal that follows the client point it is given and never takes the
          pointer, so the canvas under it is still what the carry is over. */}
      {[...ghosts].map(([id, ghost]) => (
        <DragGhost key={id} at={ghost.at} from={ghost.from} centered bare>
          <span className="stoat-stencil-ghost"><StencilFace stencil={ghost.stencil} /></span>
        </DragGhost>
      ))}
    </div>
  );
}
