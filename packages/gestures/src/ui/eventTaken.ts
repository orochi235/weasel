// Events a dispatcher's binding handled, so a surface it bubbles on to leaves them.
const TAKEN = new WeakSet<Event>();

/** Note that a binding handled `event`. */
export function takeEvent(event: Event): void { TAKEN.add(event); }

/** Whether a binding on some dispatcher already handled `event`. */
export function eventTaken(event: Event): boolean { return TAKEN.has(event); }
