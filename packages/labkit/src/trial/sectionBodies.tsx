import { getOwn } from '@weasel-js/registry';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { SidebarSection, TrialChromeContext, TrialContribution } from '../chrome/types';

/** Holds a section's body element where the section is drawn, docked or torn out. */
function BodySlot({ el }: { el: HTMLElement }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const slot = ref.current;
    if (!slot) return;
    slot.append(el);
    return () => {
      if (el.parentNode === slot) el.remove();
    };
  }, [el]);
  return <div ref={ref} className="lk-sidebar-body-slot" />;
}

function isOpen(id: string, item: SidebarSection, ctx: TrialChromeContext): boolean {
  if (ctx.undockedPanels.includes(id)) return true;
  return !(getOwn(ctx.collapsedSections, id) ?? item.defaultCollapsed ?? false);
}

/**
 * Keeps each sidebar section's body mounted in one place whether the section is docked or torn out, so docking
 * moves only its DOM and the body keeps its own state. `slotted` are the sections to lay out, each body replaced
 * by a slot its element moves into; `kept` renders the bodies and goes anywhere in the trial's tree. A folded
 * docked section's body unmounts, as a folded section's always has.
 */
export function useSectionBodies(
  sections: readonly TrialContribution[],
  ctx: TrialChromeContext,
): { slotted: TrialContribution[]; kept: ReactNode } {
  const [hosts] = useState(() => new Map<string, HTMLElement>());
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
        ? { ...c, item: { ...c.item, body: <BodySlot el={hostFor(c.id)} /> } }
        : c,
  );
  const kept = sections.flatMap((c) =>
    c.region === 'sidebar' && c.item && isOpen(c.id, c.item, ctx)
      ? [createPortal(c.item.body, hostFor(c.id), c.id)]
      : [],
  );
  return { slotted, kept };
}
