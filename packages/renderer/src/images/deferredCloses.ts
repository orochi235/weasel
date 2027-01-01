interface Ticket { readonly ref: WeakRef<ImageBitmap>; readonly since: number }

/**
 * Dropped bitmaps whose close waits on something, each held weakly, so one nothing else references can be
 * collected rather than kept until the wait ends. A bitmap is listed once, under the last `since` it was added at.
 */
export class DeferredCloses {
  private readonly tickets = new Set<Ticket>();
  private readonly ticketOf = new WeakMap<ImageBitmap, Ticket>();
  /** The size at which collected entries are next swept out. */
  private sweepAt = 64;

  /** How many are listed, those collected since the last sweep included. */
  get size(): number { return this.tickets.size; }

  has(bitmap: ImageBitmap): boolean { return this.ticketOf.has(bitmap); }

  /** List `bitmap`. Calls take `since` in rising order. */
  add(bitmap: ImageBitmap, since = 0): void {
    const before = this.ticketOf.get(bitmap);
    if (before) this.tickets.delete(before);
    const ticket = { ref: new WeakRef(bitmap), since };
    this.ticketOf.set(bitmap, ticket);
    this.tickets.add(ticket);
    if (this.tickets.size < this.sweepAt) return;
    for (const t of this.tickets) if (t.ref.deref() === undefined) this.tickets.delete(t);
    this.sweepAt = Math.max(64, this.tickets.size * 2);
  }

  /** Unlist every bitmap added at a `since` under `before`, and return those not collected. */
  take(before = Infinity): ImageBitmap[] {
    const taken: ImageBitmap[] = [];
    for (const ticket of this.tickets) {
      if (ticket.since >= before) break;
      this.tickets.delete(ticket);
      const bitmap = ticket.ref.deref();
      if (bitmap === undefined) continue;
      this.ticketOf.delete(bitmap);
      taken.push(bitmap);
    }
    this.sweepAt = Math.min(this.sweepAt, Math.max(64, this.tickets.size * 2));
    return taken;
  }
}
