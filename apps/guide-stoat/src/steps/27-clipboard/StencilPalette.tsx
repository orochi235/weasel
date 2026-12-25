import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  DRAG_THRESHOLD_PX, isPrimaryPress, pastDragThreshold, startCarry, type Carry, type SceneCanvasApi,
} from '@weasel-js/core';
import { swallowNextClick } from '@weasel-js/routing';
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

/** One carry in flight, as its ghost draws it: the stencil, the button it left, and the pointer in client space. */
interface Ghost {
  stencil: Stencil;
  from: Element;
  at: { left: number; top: number };
}

/** Stoat's stencils, as the kit's buttons in a bar outside the canvas. A press on one starts a carry: the press stays
 *  captured to the button, and each canvas the pointer comes over hears the carry as a gesture. A click hands the
 *  main canvas the stencil as content instead, so the palette works from a keyboard too. */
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

  // --8<-- [start:press]
  const press = (stencil: Stencil, e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!isPrimaryPress(e)) return;
    const from = e.currentTarget;
    const origin = { clientX: e.clientX, clientY: e.clientY };
    const { pointerId } = e;
    // Until the pointer has moved this far the press is still a click, and no canvas hears of it.
    let carried = false;
    const done = () => {
      live.current.delete(carry);
      setGhost(pointerId, null);
    };
    const carry: Carry = startCarry(from, e, { type: STENCIL_TYPE, value: stencil.id }, {
      onMove: (move) => {
        carried ||= pastDragThreshold(origin, move, DRAG_THRESHOLD_PX);
        if (carried) setGhost(pointerId, { stencil, from, at: { left: move.clientX, top: move.clientY } });
      },
      onEnd: ({ event }) => {
        carried ||= pastDragThreshold(origin, event, DRAG_THRESHOLD_PX);
        done();
        // The release raises a click on the button the press began on, which would add a second box.
        if (carried) swallowNextClick(window);
      },
      // Escape, a lost pointer, or the window losing focus. Any canvas the carry was over has heard it leave.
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
          onClick={() => canvas?.ingest([{ kind: 'string', mime: STENCIL_TYPE, text: stencil.id }])}
        >
          {stencil.label}
        </Button>
      ))}
      {/* The kit's ghost, one for each carry: a portal that follows the client point it is given and never takes the
          pointer, so the canvas under it is still what the carry is over. */}
      {[...ghosts].map(([pointer, ghost]) => (
        <DragGhost key={pointer} at={ghost.at} from={ghost.from} centered bare>
          <span className="stoat-stencil-ghost"><StencilFace stencil={ghost.stencil} /></span>
        </DragGhost>
      ))}
    </Bar>
  );
}
