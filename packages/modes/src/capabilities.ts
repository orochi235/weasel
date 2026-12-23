/** The verbs a capability tag may end in. Closed: an app adds nouns, never verbs. */
export const CAPABILITY_VERBS = Object.freeze([
  'create',
  'select',
  'edit',
  'transform',
  'sample',
  'apply',
  'navigate',
] as const);

/** One of `CAPABILITY_VERBS`. */
export type CapabilityVerb = (typeof CAPABILITY_VERBS)[number];

/** One thing a tool, contribution or action does, written `noun.verb`: `path.create`, `anchors.edit`. The
 *  noun is open, and an app's own takes its namespace (`stoat:link.create`); the verb is one of
 *  `CAPABILITY_VERBS`. The type also admits a `*` noun (`*.create`), which only a {@link CapabilityPattern} may
 *  have: registering a tool or contribution that carries one throws. */
export type CapabilityTag = `${string}.${CapabilityVerb}`;

/** What a mode's `allows` names: a tag, or a tag with `*` for its noun (`*.create`), its verb (`path.*`), or
 *  both (`*.*`). A `*` stands for a whole part, never part of one. */
export type CapabilityPattern = CapabilityTag | `${string}.*`;

/** The tags the kit's own tools and actions carry or ask for. */
export const SHIPPED_TAGS = Object.freeze([
  'view.navigate',
  'node.select',
  'path.create',
  'shape.create',
  'text.create',
  'anchors.edit',
  'text.edit',
  'page.edit',
  'scene.edit',
  'path.edit',
  'stroke.edit',
  'rig.edit',
  'selection.transform',
  'color.sample',
  'fill.apply',
] as const);

/** One of the tags in `SHIPPED_TAGS`. */
export type ShippedTag = (typeof SHIPPED_TAGS)[number];

/** Allowed in every mode and never listed in one: every `navigate` tag. Frozen, like `SHIPPED_TAGS`, since
 *  every registry on the page shares it. */
export const IMPLICIT_CAPABILITIES: readonly CapabilityPattern[] = Object.freeze(['*.navigate']);

/** The tags a mode permits, as everything that gates on a mode reads them: one question, whether a tag is
 *  allowed. A `ReadonlySet` of tags is one. */
export interface AllowedCapabilities {
  has(tag: string): boolean;
}

/**
 * Whether a tool or contribution carrying `tags` may be used while `allowed`
 * is what the active mode permits. Every tag has to be allowed: a
 * tag names something the entry does, and one refused thing refuses the entry.
 * An entry with no tags asks for nothing and is allowed everywhere.
 */
export function capabilitiesAllowed(allowed: AllowedCapabilities, tags: readonly CapabilityTag[] | undefined): boolean {
  return tags === undefined || tags.every((tag) => allowed.has(tag));
}

/** Whether a string is one of the shipped `SHIPPED_TAGS`. An app-defined tag is
 *  still a valid `CapabilityTag` and will answer `false` here. */
export function isShippedTag(value: string): value is ShippedTag {
  return (SHIPPED_TAGS as readonly string[]).includes(value);
}

const VERBS: ReadonlySet<string> = new Set(CAPABILITY_VERBS);
const BAD_NOUN = /[.*/\s]/;

/** The noun and verb of `text`, or `undefined` when it is not a tag: one `.`, a noun holding none of `.`,
 *  `*`, `/` or whitespace, and a verb from `CAPABILITY_VERBS`. With `wild`, either part may be `*`. */
function partsOf(text: string, wild: boolean): { noun: string; verb: string } | undefined {
  const dot = text.indexOf('.');
  if (dot <= 0) return undefined;
  const noun = text.slice(0, dot);
  const verb = text.slice(dot + 1);
  const nounOk = (wild && noun === '*') || !BAD_NOUN.test(noun);
  const verbOk = (wild && verb === '*') || VERBS.has(verb);
  return nounOk && verbOk ? { noun, verb } : undefined;
}

/** Whether `value` is a well-formed `CapabilityTag`. */
export function isCapabilityTag(value: string): value is CapabilityTag {
  return partsOf(value, false) !== undefined;
}

/** Whether `value` is a well-formed `CapabilityPattern`. */
export function isCapabilityPattern(value: string): value is CapabilityPattern {
  return partsOf(value, true) !== undefined;
}

/** A tag's noun: `path` for `path.create`, `stoat:link` for `stoat:link.create`. */
export function nounOf(tag: CapabilityTag): string {
  return tag.slice(0, tag.indexOf('.'));
}

/** A tag's verb: `create` for `path.create`. */
export function verbOf(tag: CapabilityTag): CapabilityVerb {
  return tag.slice(tag.indexOf('.') + 1) as CapabilityVerb;
}

/** Throw unless every one of `tags` is a well-formed tag, naming `owner` (a tool id, a mode id) in the
 *  message. With `wild`, patterns are accepted too. */
export function checkCapabilities(tags: readonly string[], owner: string, wild = false): void {
  for (const tag of tags) {
    if (partsOf(tag, wild) === undefined) {
      throw new Error(
        `weasel: ${owner} names capability "${tag}", which is not a ${wild ? 'pattern' : 'tag'}: `
        + `write noun.verb, the verb one of ${CAPABILITY_VERBS.join(', ')}${wild ? ', and either part may be *' : ''}`,
      );
    }
  }
}

/** Whether `tag` matches any of `patterns`, compiled once. */
function matcherFor(patterns: readonly CapabilityPattern[]): (tag: string) => boolean {
  const exact = new Set<string>();
  const nouns = new Set<string>();
  const verbs = new Set<string>();
  let any = false;
  for (const pattern of patterns) {
    const parts = partsOf(pattern, true);
    if (!parts) continue;
    if (parts.noun === '*' && parts.verb === '*') any = true;
    else if (parts.noun === '*') verbs.add(parts.verb);
    else if (parts.verb === '*') nouns.add(parts.noun);
    else exact.add(pattern);
  }
  return (tag) => {
    const parts = partsOf(tag, false);
    if (!parts) return false;
    return any || exact.has(tag) || nouns.has(parts.noun) || verbs.has(parts.verb);
  };
}

const implicit = matcherFor(IMPLICIT_CAPABILITIES);

/** What a mode allowing only `patterns` permits: a tag matching one of them, or `IMPLICIT_CAPABILITIES`. */
export function capabilitiesAllowing(patterns: readonly CapabilityPattern[]): AllowedCapabilities {
  const allowed = matcherFor(patterns);
  return { has: (tag) => implicit(tag) || allowed(tag) };
}

/** What a mode barring `patterns` permits: every well-formed tag matching none of them. An implicit tag is
 *  never barred. */
export function capabilitiesBarring(patterns: readonly CapabilityPattern[]): AllowedCapabilities {
  const barred = matcherFor(patterns);
  return { has: (tag) => implicit(tag) || (isCapabilityTag(tag) && !barred(tag)) };
}
