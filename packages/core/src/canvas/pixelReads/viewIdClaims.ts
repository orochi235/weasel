import type { ViewRegistration } from '../subviews/viewRegistry';

/** A registration and the view it stands for: one `owner` per mounted view, the same across the registrations it
 *  rebuilds. */
interface Claim {
  reg: ViewRegistration;
  owner: object;
  ticket: number;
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
  add: (reg: ViewRegistration, owner: object) => void;
  /** Whether `reg` was registered. */
  remove: (reg: ViewRegistration) => boolean;
  changed: () => void;
}): (reg: ViewRegistration, owner: object) => () => void {
  const { get, add, remove, changed } = entries;
  /** Views skipped for an id another view holds, in the order they arrived. */
  const waiting: Claim[] = [];
  const handoffs = new Map<string, { from: object; promoted: Claim }>();
  const vacated = new Map<object, Claim>();
  let nextTicket = 0;
  const enqueue = (claim: Claim): void => {
    const at = waiting.findIndex((other) => other.ticket > claim.ticket);
    waiting.splice(at < 0 ? waiting.length : at, 0, claim);
  };
  const take = ({ reg, owner }: Claim): void => { add(reg, owner); };
  return (reg, owner) => {
    const previous = vacated.get(owner);
    const rebuilding = previous?.reg.id === reg.id;
    const claim = { reg, owner, ticket: rebuilding ? previous.ticket : nextTicket++ };
    vacated.delete(owner);
    const holder = get(reg.id);
    const handoff = handoffs.get(reg.id);
    if (holder && handoff && handoff.promoted.reg === holder && handoff.from === owner) {
      // The former holder rebuilding: it takes the id back, and the promoted view returns to the front.
      handoffs.delete(reg.id);
      remove(holder);
      enqueue(handoff.promoted);
      take(claim);
    } else if (holder && holder !== reg) {
      if (!rebuilding) {
        console.error(`[weasel] <CanvasView id="${reg.id}">: another view on this canvas already has that id, so this one is skipped until that view goes away. View ids are unique per canvas; rename one.`);
      }
      enqueue(claim);
    } else take(claim);
    return () => {
      const at = waiting.findIndex((c) => c.reg === reg);
      if (at >= 0) {
        waiting.splice(at, 1);
        vacated.set(owner, claim);
        queueMicrotask(() => { if (vacated.get(owner) === claim) vacated.delete(owner); });
        return;
      }
      if (!remove(reg)) return;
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
