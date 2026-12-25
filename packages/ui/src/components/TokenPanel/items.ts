import { getOwn } from '@weasel-js/registry';
import { shortName } from './parts';
import { splitUnit, type TokenEntry, type TokenScale } from './tokenTypes';

type FamilyKind = 'family' | 'scale';
export type ItemKind = 'row' | FamilyKind;
/** A section's row, family or scale. A scale holding a token its group's generator names carries that generator, which
 *  its rule controls, slider and reset follow; one formed by count alone has none. */
export type Item =
  | { kind: 'row'; token: TokenEntry }
  | { kind: FamilyKind; group: string; tokens: TokenEntry[]; generator?: TokenScale };

const SCALAR = new Set(['dimension', 'duration', 'number']);

function familyKindOf(token: TokenEntry): FamilyKind | null {
  if (token.type === 'color') return 'family';
  return SCALAR.has(token.type) && splitUnit(token.value) ? 'scale' : null;
}

/** What `token` draws in, given what it `was` drawn in where that is kept. A scale cannot keep a step that is no amount. */
const kindOf = (token: TokenEntry, was: ItemKind | undefined): FamilyKind | null =>
  (was === 'row' ? null : was === 'family' ? was : familyKindOf(token));

/** A section's tokens as it draws them: a row each, but for a group's colors or sizes drawn together, and a group
 *  `scales` generates, drawn as its scale where any of the tokens it generates is in the section. A token named in
 *  `kept` stays in what that says it was drawn in, a family or a scale however few of its group are left. */
export function itemsOf(
  tokens: readonly TokenEntry[],
  familySize: number,
  scales?: Readonly<Record<string, TokenScale>>,
  kept?: ReadonlyMap<string, ItemKind>,
): Item[] {
  const counts = new Map<string, number>();
  const generators = new Map<string, TokenScale>();
  for (const token of tokens) {
    const kind = kindOf(token, kept?.get(token.name));
    if (kind) counts.set(`${kind}:${token.group}`, (counts.get(`${kind}:${token.group}`) ?? 0) + 1);
    const generator = kind === 'scale' && scales ? getOwn(scales, token.group) : undefined;
    if (generator?.tokens.includes(token.name)) generators.set(token.group, generator);
  }
  const families = new Map<string, Extract<Item, { kind: FamilyKind }>>();
  const items: Item[] = [];
  for (const token of tokens) {
    const kind = kindOf(token, kept?.get(token.name));
    const key = `${kind}:${token.group}`;
    const generated = kind === 'scale' && generators.has(token.group);
    const held = kind !== null && kept?.get(token.name) === kind;
    if (!kind || (!generated && !held && (counts.get(key) ?? 0) < familySize)) {
      items.push({ kind: 'row', token });
      continue;
    }
    let family = families.get(key);
    if (!family) {
      family = generated ? { kind, group: token.group, tokens: [], generator: generators.get(token.group) } : { kind, group: token.group, tokens: [] };
      families.set(key, family);
      items.push(family);
    }
    family.tokens.push(token);
  }
  return items;
}

/** The tokens a group's reset covers from a section drawing `drawn` of it as `kind`: those, and any the panel draws in
 *  other sections that would join them in one. */
export function resetTokens(kind: FamilyKind, drawn: readonly TokenEntry[], group: readonly TokenEntry[], generator?: TokenScale): TokenEntry[] {
  const names = new Set([...drawn.map((t) => t.name), ...(generator?.tokens ?? [])]);
  return group.filter((t) => t.overridden && (names.has(t.name) || familyKindOf(t) === kind));
}

type RunLabel = { group: string; step: string; leadShown: boolean };

/** Rows standing together that share a group, each named by what it adds to the group's name, so the name is read
 *  once down the rail. A row whose name does not start with its group stands alone. */
export function rowRuns(items: readonly Item[], prefix: string): Map<string, RunLabel> {
  const out = new Map<string, RunLabel>();
  let run: TokenEntry[] = [];
  const flush = () => {
    if (run.length >= 2) {
      const group = shortName(run[0]?.group ?? '', prefix);
      run.forEach((token, i) => {
        const short = shortName(token.name, prefix);
        const step = short === group ? '' : short.slice(group.length + 1);
        // A row named as its group has no step to draw, so it shows the group however far down the run it is.
        out.set(token.name, { group, step, leadShown: i === 0 || !step });
      });
    }
    run = [];
  };
  for (const item of items) {
    const token = item.kind === 'row' ? item.token : null;
    const group = token && shortName(token.group, prefix);
    const short = token && shortName(token.name, prefix);
    const fits = token && group && short && (short === group || short.startsWith(`${group}-`));
    if (!fits || (run[0] && run[0].group !== token.group)) flush();
    if (fits) run.push(token);
  }
  flush();
  return out;
}
