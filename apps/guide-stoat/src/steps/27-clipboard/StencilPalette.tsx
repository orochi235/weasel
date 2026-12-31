import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { type SceneCanvasApi } from '@weasel-js/core';
import { DRAG_THRESHOLD_PX, isPrimaryPress, pastDragThreshold, startCarry, type Carry } from '@weasel-js/routing';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Button } from '@weasel-js/ui/components/Button';
import { DragGhost } from '@weasel-js/ui/components/DragGhost';
import { STENCILS, STENCIL_TYPE, type Stencil } from './stencils';

/** A stencil's box as a picture: in its button's icon slot, and at a box's size as the ghost of a carry. */
function StencilFace({ stencil }: { stencil: Stencil }) {
  return (
    <svg className="stoat-stencil-face" viewBox="0 0 120 80" aria-hidden="true">
      <rect x="1" y="1" width="118" height="78" rx="10" fill={stencil.fill} stroke={stencil.stroke} strokeWidth="2" />
    </svg>
  );
}

/** A carry in flight, as its ghost draws it: the stencil, the button it left, and the pointer in client space. */
interface Ghost {
  stencil: Stencil;
  from: Element;
  at: { left: number; top: number };
}

const NO_GHOSTS: ReadonlyMap<number, Ghost> = new Map();

/** Whether a client point is inside an element's box. */
function within(el: Element, at: { clientX: number; clientY: number }): boolean {
  const box = el.getBoundingClientRect();
  return at.clientX >= box.left && at.clientX <= box.right && at.clientY >= box.top && at.clientY <= box.bottom;
}

/** A held Enter adds one box: a native button clicks again on each repeated Enter keydown, so a repeat is refused its
 *  click. Space clicks on its keyup, which does not repeat. */
function holdEnterOnce(e: KeyboardEvent<HTMLButtonElement>) {
  if (e.key === 'Enter' && e.repeat) e.preventDefault();
}

/** Stoat's stencils, as the kit's buttons in a bar outside the canvas. A press on one starts a carry: the press stays
 *  captured to the button, and each canvas the pointer comes over hears the carry as a gesture. A press let go on its
 *  button before it carried, or a click no pointer made (Enter, Space, assistive tech), hands the main canvas the
 *  stencil as content instead, so the palette works from a keyboard too. */
export function StencilPalette({ canvas }: { canvas: SceneCanvasApi | null }) {
  const add = (stencil: Stencil) => canvas?.ingest([{ kind: 'string', mime: STENCIL_TYPE, text: stencil.id }]);
  // By pointer, so two fingers carrying at once each move their own ghost.
  const [ghosts, setGhosts] = useState(NO_GHOSTS);
  const showGhost = (pointerId: number, ghost: Ghost) => setGhosts((all) => new Map(all).set(pointerId, ghost));
  const dropGhost = (pointerId: number) => setGhosts((all) => {
    if (!all.has(pointerId)) return all;
    const rest = new Map(all);
    rest.delete(pointerId);
    return rest;
  });
  // A carry that outlived the palette would still drop its stencil, and a wait for a canceled press's release would
  // keep its listeners, so unmounting cancels any still open.
  const live = useRef(new Set<{ cancel(): void }>());
  useEffect(() => {
    const open = live.current;
    return () => {
      for (const entry of [...open]) entry.cancel();
    };
  }, []);

  // --8<-- [start:press]
  const press = (stencil: Stencil, e: ReactPointerEvent<HTMLButtonElement>) => {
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
    // The press is settled here, from its own carry, and only once: the click the browser raises after it is left
    // alone (`onClick` below), so no press needs to swallow one, and none can swallow another pointer's.
    const carry: Carry = startCarry(from, e, { type: STENCIL_TYPE, value: stencil.id }, {
      onMove: (move) => {
        carried ||= pastDragThreshold(origin, move, DRAG_THRESHOLD_PX);
        if (carried) showGhost(id, { stencil, from, at: { left: move.clientX, top: move.clientY } });
      },
      onEnd: ({ event }) => {
        carried ||= pastDragThreshold(origin, event, DRAG_THRESHOLD_PX);
        done();
        // A press that never became a carry, let go on the button it began on, is that button's click. The release's
        // target is the capturing button wherever it was let go, so its point decides.
        if (!carried && within(from, event)) add(stencil);
      },
      // Escape, a lost pointer, or the window losing focus. Any canvas the carry was over has heard it leave, and the
      // release still to come adds nothing.
      onCancel: done,
    }, { slop: DRAG_THRESHOLD_PX });
    live.current.add(carry);
  };
  // --8<-- [end:press]

  return (
    <Bar label="Stencils" className="stoat-stencils">
      {STENCILS.map((stencil) => (
        <Button
          key={stencil.id}
          leadingIcon={<StencilFace stencil={stencil} />}
          onPointerDown={(e) => press(stencil, e)}
          onKeyDown={holdEnterOnce}
          // A pointer's press settles itself, above; a click no press made (a key, assistive tech) adds here.
          onClick={(e) => { if (e.detail === 0) add(stencil); }}
        >
          {stencil.label}
        </Button>
      ))}
      {/* The kit's ghost, one for each carry: a portal that follows the client point it is given and never takes the
          pointer, so the canvas under it is still what the carry is over. */}
      {[...ghosts].map(([id, ghost]) => (
        <DragGhost key={id} at={ghost.at} from={ghost.from} centered bare>
          <span className="stoat-stencil-ghost"><StencilFace stencil={ghost.stencil} /></span>
        </DragGhost>
      ))}
    </Bar>
  );
}
