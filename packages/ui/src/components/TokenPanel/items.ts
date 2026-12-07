import { getOwn } from '@weasel-js/registry';
import { shortName } from './parts';
import { splitUnit, type TokenEntry, type TokenScale } from './tokenTypes';

type FamilyKind = 'family' | 'scale';
type Item = { kind: 'row'; token: TokenEntry } | { kind: FamilyKind; group: string; tokens: TokenEntry[] };

const SCALAR = new Set(['dimension', 'duration', 'number']);

function familyKindOf(token: TokenEntry): FamilyKind | null {
  if (token.type === 'color') return 'family';
  return SCALAR.has(token.type) && splitUnit(token.value) ? 'scale' : null;
}

/** A section's tokens as it draws them: a row each, but for a group's colors or sizes drawn together, and a group
 *  `scales` generates, drawn as its scale where any of the tokens it generates is in the section. */
export function itemsOf(tokens: readonly TokenEntry[], familySize: number, scales?: Readonly<Record<string, TokenScale>>): Item[] {
  const counts = new Map<string, number>();
  const generators = new Set<string>();
  for (const token of tokens) {
    const kind = familyKindOf(token);
    if (kind) counts.set(`${kind}:${token.group}`, (counts.get(`${kind}:${token.group}`) ?? 0) + 1);
    if (kind === 'scale' && scales && getOwn(scales, token.group)?.tokens.includes(token.name)) generators.add(token.group);
  }
  const families = new Map<string, Extract<Item, { kind: FamilyKind }>>();
  const items: Item[] = [];
  for (const token of tokens) {
    const kind = familyKindOf(token);
    const key = `${kind}:${token.group}`;
    const generated = kind === 'scale' && generators.has(token.group);
    if (!kind || (!generated && (counts.get(key) ?? 0) < familySize)) {
      items.push({ kind: 'row', token });
      continue;
    }
    let family = families.get(key);
    if (!family) {
      family = { kind, group: token.group, tokens: [] };
      families.set(key, family);
      items.push(family);
    }
    family.tokens.push(token);
  }
  return items;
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
