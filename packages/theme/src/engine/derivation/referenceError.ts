/**
 * What `derive` throws on a reference it cannot follow, carrying the names at fault so a caller need not read them
 * back out of the message.
 *
 * `scope` says which names these are: `token` for the final tokens (pins, components and everything generated), and
 * `semantic` for semantic rules, which may share a name with a pin without being it.
 */
export class ThemeReferenceError extends Error {
  /** `dangling`: `owner` refers to `target`, which nothing defines. `cycle`: `members` refer around in a loop. */
  readonly kind: 'dangling' | 'cycle';
  readonly scope: 'token' | 'semantic';
  /** The names at fault: the owner of a dangling reference, or every member of a cycle, in reference order. Names
   *  that only lead into a cycle are not among them. */
  readonly members: readonly string[];
  /** For a dangling reference, the name it reaches for. */
  readonly target: string | undefined;

  constructor(message: string, fault: { kind: 'dangling' | 'cycle'; scope: 'token' | 'semantic'; members: readonly string[]; target?: string }) {
    super(message);
    this.name = 'ThemeReferenceError';
    this.kind = fault.kind;
    this.scope = fault.scope;
    this.members = fault.members;
    this.target = fault.target;
  }
}

/** The members of the cycle `trail` closes by reaching `again`: `trail` from `again`'s first place in it. */
export const cycleOf = (trail: readonly string[], again: string): string[] => trail.slice(Math.max(0, trail.indexOf(again)));
