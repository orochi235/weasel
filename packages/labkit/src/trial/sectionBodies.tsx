import { type ReactNode, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { isDocked } from '../chrome/regions/docked';
import type { TrialContribution } from '../chrome/types';

type Claim = (id: string) => () => void;

/** Holds section `id`'s body element where the section is drawn, docked or torn out, and keeps the body mounted
 *  while it does. */
function BodySlot({ id, el, claim }: { id: string; el: HTMLElement; claim: Claim }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const slot = ref.current;
    if (!slot) return;
    slot.append(el);
    const release = claim(id);
    return () => {
      release();
      if (el.parentNode === slot) el.remove();
    };
  }, [id, el, claim]);
  return <div ref={ref} className="lk-sidebar-body-slot" />;
}

/**
 * Keeps each sidebar section's body mounted in one place whether the section is docked or torn out, so docking
 * moves only its DOM and the body keeps its own state. `slotted` are the sections to lay out, each body replaced
 * by a slot its element moves into; `kept` renders the bodies and goes anywhere in the trial's tree. A docked body
 * is mounted only while a slot holds it, so a folded section's, or a closed float panel's, unmounts as it always
 * has; a torn-out one stays mounted while the workspace makes its panel.
 */
export function useSectionBodies(
  sections: readonly TrialContribution[],
  undocked: readonly string[],
): {
  slotted: TrialContribution[];
  kept: ReactNode;
} {
  const [hosts] = useState(() => new Map<string, HTMLElement>());
  const [held, setHeld] = useState<ReadonlyMap<string, number>>(() => new Map());
  // A slot that leaves keeps its body at a count of zero until the next commit is out: docking into a sidebar pane
  // that was gone mounts the slot taking the body one commit after the old one left.
  const claim = useCallback<Claim>((id) => {
    const by = (n: number) => (was: ReadonlyMap<string, number>) => {
      const next = new Map(was);
      const count = (was.get(id) ?? 0) + n;
      return next.set(id, count);
    };
    setHeld(by(1));
    return () => setHeld(by(-1));
  }, []);
  useLayoutEffect(() => {
    if (![...held.values()].includes(0)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a body let go must outlast the commit its slot left in
    setHeld((was) => new Map([...was].filter(([, count]) => count > 0)));
  }, [held]);
  useLayoutEffect(() => {
    const live = new Set(sections.filter((c) => c.region === 'sidebar' && c.item).map((c) => c.id));
    for (const id of hosts.keys()) {
      if (!live.has(id)) hosts.delete(id);
    }
  }, [hosts, sections]);
  if (typeof document === 'undefined') return { slotted: [...sections], kept: null };
  const hostFor = (id: string): HTMLElement => {
    let el = hosts.get(id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'lk-sidebar-body-host';
      hosts.set(id, el);
    }
    return el;
  };
  const slotted = sections.map(
    (c): TrialContribution =>
      c.region === 'sidebar' && c.item
        ? {
            ...c,
            item: { ...c.item, body: <BodySlot id={c.id} el={hostFor(c.id)} claim={claim} /> },
          }
        : c,
  );
  const kept = sections.flatMap((c) =>
    c.region === 'sidebar' && c.item && (held.has(c.id) || !isDocked(c, undocked))
      ? [createPortal(c.item.body, hostFor(c.id), c.id)]
      : [],
  );
  return { slotted, kept };
}
