/** Names as a kind writes them, kept apart where writing would make two read as one. */
import { freshId } from '@weasel-js/registry';

/** Each of `names` as `spell` writes it, a spelling that another name already has numbered from 2 after `sep` so the
 *  two stay apart. A name `spell` leaves as it is, or spells empty, keeps that spelling. `numbered` hears when one was
 *  numbered. */
export function distinctSpellings(
  names: Iterable<string>, spell: (name: string) => string, numbered: () => void, sep = '-',
): Map<string, string> {
  const spelled = new Map([...new Set(names)].map((name) => [name, spell(name)]));
  const taken = new Set([...spelled].filter(([name, s]) => name === s).map(([name]) => name));
  const out = new Map<string, string>();
  for (const [name, s] of spelled) {
    if (name === s || s === '') {
      out.set(name, s);
      continue;
    }
    const pick = freshId(s, taken, { bare: true, from: 2, sep });
    if (pick !== s) numbered();
    taken.add(pick);
    out.set(name, pick);
  }
  return out;
}
