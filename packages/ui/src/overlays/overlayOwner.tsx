import { drawnParentOf } from '../drawnParentOf';
import { createContext, useContext, useMemo, type ReactElement, type ReactNode } from 'react';

/** The owners in scope, space-separated, nearest last; empty where none is. */
const OverlayOwnersContext = createContext('');

/** Props for {@link OverlayOwner}. */
export interface OverlayOwnerProps {
  /** The mark its overlays carry: one word, no whitespace. */
  owner: string;
  children: ReactNode;
}

/**
 * Marks every kit overlay opened below it as `owner`'s, beside the owners of any enclosing `OverlayOwner`. Context
 * passes through portals, so a popover opened from inside a popover keeps the mark. {@link isOwnedOverlay} reads it,
 * for a component that has to tell its own portaled chrome from an unrelated menu or dialog.
 */
export function OverlayOwner({ owner, children }: OverlayOwnerProps): ReactElement {
  const outer = useContext(OverlayOwnersContext);
  const owners = useMemo(() => (outer === '' ? owner : `${outer} ${owner}`), [outer, owner]);
  if (owner === '' || /\s/.test(owner)) throw new Error(`OverlayOwner: owner must be one word, not "${owner}"`);
  return <OverlayOwnersContext.Provider value={owners}>{children}</OverlayOwnersContext.Provider>;
}

/** The attributes a kit overlay's root carries. */
export interface OverlayMark {
  'data-weasel-overlay': '';
  /** The owners in scope where it opened, space-separated. */
  'data-weasel-overlay-owner'?: string;
}

/**
 * The attributes every overlay the kit renders into a portal spreads on its root: `data-weasel-overlay`, which says
 * the DOM belongs to the control that opened it, and the owners the enclosing {@link OverlayOwner}s name.
 */
export function useOverlayMark(): OverlayMark {
  const owners = useContext(OverlayOwnersContext);
  return useMemo(
    () => (owners === '' ? { 'data-weasel-overlay': '' } : { 'data-weasel-overlay': '', 'data-weasel-overlay-owner': owners }),
    [owners],
  );
}

/** Is `el` inside a kit overlay opened below an `OverlayOwner` naming `owner`? */
export function isOwnedOverlay(el: Element, owner: string): boolean {
  const selector = `[data-weasel-overlay-owner~="${owner.replace(/["\\]/g, '\\$&')}"]`;
  for (let at: Element | null = el; at; at = drawnParentOf(at)) {
    if (at.matches(selector)) return true;
  }
  return false;
}
