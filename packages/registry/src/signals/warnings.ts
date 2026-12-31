interface WarningList {
  readonly lead: string;
  readonly items: Set<string>;
}

/** Collects warnings, each once, in the order first met. */
export class Warnings {
  private readonly entries: (string | WarningList)[] = [];
  private readonly seen = new Set<string>();
  private readonly listed = new Map<string, WarningList>();

  add(message: string): void {
    if (this.seen.has(message)) return;
    this.seen.add(message);
    this.entries.push(message);
  }

  /** Adds `item` to a list warning: one sentence, `lead` then every item named. */
  list(lead: string, item: string): void {
    let entry = this.listed.get(lead);
    if (!entry) {
      entry = { lead, items: new Set() };
      this.listed.set(lead, entry);
      this.entries.push(entry);
    }
    entry.items.add(item);
  }

  all(): string[] {
    return [...new Set(this.entries.map((entry) =>
      typeof entry === 'string' ? entry : `${entry.lead}: ${[...entry.items].join(', ')}.`,
    ))];
  }
}
