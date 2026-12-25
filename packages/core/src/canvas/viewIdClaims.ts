import type { ViewRegistration } from './viewRegistry';

/** A registration and the view it stands for: one `owner` per mounted view, the same across the registrations it
 *  rebuilds. */
interface Claim {
  reg: ViewRegistration;
  owner: object;
}

/**
 * `ViewRegistry.register` over a registry's entries, keeping view ids unique: a view whose id another holds
 * waits, and the first waiting takes the id when it frees.
 *
 * A view rebuilding its registration releases the old one and registers the new one in the same commit, so the
 * view is named by `owner`, not by its registration. Within the task a holder lets go of an id, only that owner may
 * take it back from the waiter promoted to it; any other claimant waits. A waiting owner that rebuilds keeps its
 * place in the queue.
 */
export function createViewIdClaims(entries: {
  get: (id: string) => ViewRegistration | undefined;
  add: (reg: ViewRegistration) => void;
  /** Whether `reg` was registered. */
  remove: (reg: ViewRegistration) => boolean;
  changed: () => void;
}): (reg: ViewRegistration, owner: object) => () => void {
  const { get, add, remove, changed } = entries;
  /** Views skipped for an id another view holds, in the order they arrived. */
  const waiting: Claim[] = [];
  /** Who holds each held registration. */
  const owners = new Map<ViewRegistration, object>();
  /** Per id handed on this task: the owner that let it go, and the waiter promoted to it. */
  const handoffs = new Map<string, { from: object; promoted: Claim }>();
  /** Where each waiting owner that released its registration this task stood in the queue. */
  const vacated = new Map<object, number>();
  const take = (claim: Claim): void => {
    owners.set(claim.reg, claim.owner);
    add(claim.reg);
  };
  return (reg, owner) => {
    const holder = get(reg.id);
    const handoff = handoffs.get(reg.id);
    if (holder && handoff && handoff.promoted.reg === holder && handoff.from === owner) {
      // The former holder rebuilding: it takes the id back, and the promoted view returns to the front.
      handoffs.delete(reg.id);
      remove(holder);
      owners.delete(holder);
      waiting.unshift(handoff.promoted);
      take({ reg, owner });
    } else if (holder && holder !== reg) {
      const at = vacated.get(owner);
      if (at === undefined) {
        console.error(`[weasel] <CanvasView id="${reg.id}">: another view on this canvas already has that id, so this one is skipped until that view goes away. View ids are unique per canvas; rename one.`);
        waiting.push({ reg, owner });
      } else {
        vacated.delete(owner);
        waiting.splice(at, 0, { reg, owner });
      }
    } else take({ reg, owner });
    return () => {
      const at = waiting.findIndex((c) => c.reg === reg);
      if (at >= 0) {
        waiting.splice(at, 1);
        vacated.set(owner, at);
        queueMicrotask(() => { if (vacated.get(owner) === at) vacated.delete(owner); });
        return;
      }
      if (!remove(reg)) return;
      owners.delete(reg);
      const next = waiting.findIndex((c) => c.reg.id === reg.id);
      if (next < 0) { changed(); return; }
      const promoted = waiting.splice(next, 1)[0]!;
      take(promoted);
      const handoff = { from: owner, promoted };
      handoffs.set(reg.id, handoff);
      queueMicrotask(() => { if (handoffs.get(reg.id) === handoff) handoffs.delete(reg.id); });
    };
  };
}
