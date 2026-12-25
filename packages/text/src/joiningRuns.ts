import { JOINING_RUNS } from './joiningTypes.gen';

type JoiningType = 'D' | 'R' | 'L' | 'C' | 'T' | 'U';

const TRANSPARENT = /^[\p{Mn}\p{Me}\p{Cf}]/u;

let table: Map<number, JoiningType> | null = null;

function typeOf(cp: number): JoiningType {
  // Nothing below U+0300 joins or is passed over but the soft hyphen, so Latin text builds no table.
  if (cp < 0x300 && cp !== 0xad) return 'U';
  if (!table) {
    table = new Map();
    for (const run of JOINING_RUNS.split(',')) {
      const [start, rest] = run.split('.') as [string, string];
      const from = parseInt(start, 36);
      const length = parseInt(rest.slice(0, -1), 36);
      for (let c = from; c < from + length; c++) table.set(c, rest.at(-1) as JoiningType);
    }
  }
  return table.get(cp) ?? (TRANSPARENT.test(String.fromCodePoint(cp)) ? 'T' : 'U');
}

/** How `grapheme` joins the one before it: as its first character does. */
const backTypeOf = (grapheme: string): JoiningType => typeOf(grapheme.codePointAt(0)!);

/** How `grapheme` joins the one after it: as its last character that is not transparent, so a zero-width joiner
 *  or non-joiner it carries decides. */
function aheadTypeOf(grapheme: string): JoiningType {
  const cps = [...grapheme];
  for (let k = cps.length - 1; k >= 0; k--) {
    const t = typeOf(cps[k]!.codePointAt(0)!);
    if (t !== 'T') return t;
  }
  return 'T';
}

const joinsBack = (t: JoiningType | undefined) => t === 'D' || t === 'R' || t === 'C';
const joinsAhead = (t: JoiningType | undefined) => t === 'D' || t === 'L' || t === 'C';

/**
 * Per grapheme of `graphemes`, in logical order, whether its letter joins the next letter's: across any marks
 * between, so a mark carries the join of the letters around it. A grapheme ending in a zero-width joiner joins
 * ahead, and one holding a non-joiner does not.
 */
export function joinsNext(graphemes: readonly string[]): boolean[] {
  const types = graphemes.map(backTypeOf);
  const ahead = graphemes.map(aheadTypeOf);
  const solid = (i: number, step: 1 | -1): number => {
    let j = i;
    while (types[j] === 'T') j += step;
    return j;
  };
  return graphemes.map((_, i) => joinsAhead(ahead[solid(i, -1)]) && joinsBack(types[solid(i + 1, 1)]));
}

/**
 * `graphemes`, in logical order, with each stretch whose letters join one another merged into one string: the runs
 * of Arabic, Syriac, N'Ko, Mongolian and the other joining scripts that have to be shaped together to take their
 * joined forms. A grapheme holding a zero-width non-joiner ends its run, and a lone mark stays with what precedes it.
 */
export function joiningRuns(graphemes: readonly string[]): string[] {
  const joins = joinsNext(graphemes);
  const runs: string[] = [];
  let run = '';
  graphemes.forEach((g, i) => {
    run += g;
    if (i === graphemes.length - 1 || !(backTypeOf(graphemes[i + 1]!) === 'T' || joins[i])) {
      runs.push(run);
      run = '';
    }
  });
  return runs;
}

/** The first character of `text` from its start (`step` 1) or its end (-1) that joining does not pass over, or -1. */
function solidEnd(text: string, step: 1 | -1): number {
  for (let i = step === 1 ? 0 : text.length - 1; i >= 0 && i < text.length; i += step) {
    // The low half of a pair is read with its high half.
    const unit = text.charCodeAt(i);
    const high = text.charCodeAt(i - 1);
    if (step === -1 && unit >= 0xdc00 && unit <= 0xdfff && high >= 0xd800 && high <= 0xdbff) i--;
    const cp = text.codePointAt(i)!;
    if (typeOf(cp) !== 'T') return cp;
    if (step === 1 && cp > 0xffff) i++;
  }
  return -1;
}

/** The character `runs[index]` joins on one side, past any marks between, or `''` when its letter there joins none. */
function joinedAcross(runs: readonly { readonly text: string }[], index: number, step: 1 | -1): string {
  const own = solidEnd(runs[index]!.text, step === 1 ? -1 : 1);
  if (own < 0 || !(step === 1 ? joinsAhead : joinsBack)(typeOf(own))) return '';
  for (let i = index + step; i >= 0 && i < runs.length; i += step) {
    const other = solidEnd(runs[i]!.text, step);
    if (other >= 0) return (step === 1 ? joinsBack : joinsAhead)(typeOf(other)) ? String.fromCodePoint(other) : '';
  }
  return '';
}

/**
 * The characters in the runs around `runs[index]` that its first and last letters join, to be shaped with it as
 * context; undefined when neither joins across its boundary. A line break joins nothing, so neither character is ever
 * in another paragraph.
 */
export function joiningContext(
  runs: readonly { readonly text: string }[], index: number,
): { before: string; after: string } | undefined {
  const before = joinedAcross(runs, index, -1);
  const after = joinedAcross(runs, index, 1);
  return before === '' && after === '' ? undefined : { before, after };
}
