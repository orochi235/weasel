import { type ReactElement, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { IsoTile, type TileItem } from './IsoTile';
import type { IsoBox } from './isoGeometry';
import type { TileTrace, TileTraceSource } from './tileTrace';
import { usableText } from './usableText';

/** One holder's claim on the trace: focus, or one pointer over the tile. */
interface Hold {
  ended: boolean;
  release?: () => void;
}

/** A holder's slot: `focus`, or `hover:<pointerId>`. */
const sourceOf = (slot: string): TileTraceSource => (slot === 'focus' ? 'focus' : 'hover');

/** A chart's tile for `item`, claiming its key on `trace` while hovered or focused: a claim per pointer over it and one
 *  for focus, so it stays traced until the last of them lets go. */
export function TracedTile({ item, trace, traced, onPick, children, ...box }: IsoBox & {
  item: TileItem;
  trace: TileTrace;
  /** The key the chart shows traced. */
  traced: string | null;
  onPick?: (key: string) => void;
  children?: ReactNode;
}): ReactElement {
  const { key, tone, title } = item;
  // The trace and key claims go to: those of the last commit, which a handler run later must use.
  const target = useRef({ trace, key });
  const [holds] = useState(() => createHolds(() => target.current));
  useLayoutEffect(() => {
    target.current = { trace, key };
    holds.resume();
    return holds.suspend;
  }, [holds, trace, key]);
  const hover = (on: boolean) => (pointerId: number) => (on ? holds.begin : holds.end)(`hover:${pointerId}`);
  return (
    <IsoTile {...box} tone={tone} title={title} name={usableText(title) ?? key} traced={key === traced}
      onPointerEnter={hover(true)} onPointerLeave={hover(false)}
      onFocus={() => holds.begin('focus')} onBlur={() => holds.end('focus')}
      onClick={onPick ? () => onPick(key) : undefined}>
      {children}
    </IsoTile>
  );
}

/**
 * A tile's claims, a {@link Hold} per holder. A claim notifies the trace's listeners synchronously, and they may end
 * the hold, replace it or unmount the tile before `claim` returns; so a hold is filed before it claims and released at
 * once if it ended meanwhile, and taken out and marked ended before its release notifies.
 */
function createHolds(targetOf: () => { trace: TileTrace; key: string }) {
  const bySlot = new Map<string, Hold>();
  const finish = (hold: Hold): void => {
    if (hold.ended) return;
    hold.ended = true;
    const release = hold.release;
    hold.release = undefined;
    release?.();
  };
  const claim = (slot: string): void => {
    const hold: Hold = { ended: false };
    const last = bySlot.get(slot);
    bySlot.set(slot, hold);
    const { trace, key } = targetOf();
    const release = trace.claim(sourceOf(slot), key);
    if (hold.ended || bySlot.get(slot) !== hold) release();
    else hold.release = release;
    // The replaced hold lets go after the new one claims, so the key is never untraced between them.
    if (last) finish(last);
  };
  return {
    begin: claim,
    end: (slot: string): void => {
      const hold = bySlot.get(slot);
      if (!hold) return;
      bySlot.delete(slot);
      finish(hold);
    },
    /** Ends every hold for a trace or key going away, keeping its holder's slot for {@link resume}. */
    suspend: (): void => {
      for (const hold of [...bySlot.values()]) finish(hold);
    },
    /** A fresh hold, on the current trace and key, for each holder still there. */
    resume: (): void => {
      for (const [slot, hold] of [...bySlot]) if (hold.ended && bySlot.get(slot) === hold) claim(slot);
    },
  };
}
