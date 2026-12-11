/** The full vocabulary of capability tags shipped in the default preset.
 *  Apps and other consumers can add their own tags; this list is what
 *  `weasel-modes` itself uses. */
export const SHIPPED_TAGS = Object.freeze([
  'navigation',
  'creates-selection',
  'creates-paths',
  'creates-shapes',
  'creates-text',
  'edits-anchors',
  'edits-text',
  'transforms-selection',
  'samples-color',
  'applies-fill',
  'edits-page',
] as const);

/** One capability a tool or contribution declares, and a mode allows. Any
 *  string is accepted so apps can add tags of their own; `SHIPPED_TAGS` is the
 *  set this package ships. */
export type CapabilityTag = ShippedTag | (string & {});

/** Tags that are implicitly allowed in every mode — never listed per-mode.
 *  A tool carrying only these is eligible everywhere. Frozen, like
 *  `SHIPPED_TAGS`, since every registry on the page shares it. */
export const IMPLICIT_TAGS: readonly CapabilityTag[] = Object.freeze(['navigation']);

/**
 * Whether a tool or contribution carrying `tags` may be used while `allowed`
 * is the set of tags the active mode permits. Every tag has to be allowed: a
 * tag names something the entry does, and one refused thing refuses the entry.
 * An entry with no tags asks for nothing and is allowed everywhere.
 */
export function capabilitiesAllowed(allowed: ReadonlySet<string>, tags: readonly CapabilityTag[] | undefined): boolean {
  return tags === undefined || tags.every((tag) => allowed.has(tag));
}

/** One of the tags in `SHIPPED_TAGS`. */
export type ShippedTag = (typeof SHIPPED_TAGS)[number];

/** Whether a string is one of the shipped `SHIPPED_TAGS`. An app-defined tag is
 *  still a valid `CapabilityTag` and will answer `false` here. */
export function isShippedTag(value: string): value is ShippedTag {
  return (SHIPPED_TAGS as readonly string[]).includes(value);
}
