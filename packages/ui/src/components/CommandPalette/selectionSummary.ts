import { getOwn } from '@weasel-js/registry';

/** English nouns whose plural no ending rule gives, the plural of each. */
const IRREGULAR: Readonly<Record<string, string>> = {
  person: 'people', child: 'children', man: 'men', woman: 'women', mouse: 'mice', foot: 'feet', tooth: 'teeth',
  goose: 'geese', ox: 'oxen', datum: 'data', medium: 'media', criterion: 'criteria', phenomenon: 'phenomena',
  vertex: 'vertices', index: 'indices', matrix: 'matrices', appendix: 'appendices', leaf: 'leaves', half: 'halves',
  shelf: 'shelves', knife: 'knives', life: 'lives', wife: 'wives', wolf: 'wolves', calf: 'calves', self: 'selves',
  elf: 'elves', thief: 'thieves', hero: 'heroes', potato: 'potatoes', tomato: 'tomatoes', echo: 'echoes',
  cactus: 'cacti', nucleus: 'nuclei', radius: 'radii', stimulus: 'stimuli', locus: 'loci', focus: 'foci',
  sheep: 'sheep', fish: 'fish', deer: 'deer', series: 'series', species: 'species', aircraft: 'aircraft',
  quiz: 'quizzes', whiz: 'whizzes', fez: 'fezzes', loaf: 'loaves', scarf: 'scarves', wharf: 'wharves', hoof: 'hooves',
  sheaf: 'sheaves', epoch: 'epochs', stomach: 'stomachs', monarch: 'monarchs', genus: 'genera', corpus: 'corpora',
  chassis: 'chassis',
};

/** The plural of one English word given in the singular: an irregular one from the table, else by its ending. */
function pluralWord(word: string): string {
  const lower = word.toLowerCase();
  const irregular = getOwn(IRREGULAR, lower);
  if (irregular !== undefined) {
    if (word.length > 1 && word === word.toUpperCase()) return irregular.toUpperCase();
    return word[0] === lower[0] ? irregular : irregular.charAt(0).toUpperCase() + irregular.slice(1);
  }
  // Greek -sis and -xis (basis, axis) only: iris, mantis, and metropolis take -es whole.
  if (/[sx]is$/i.test(word)) return `${word.slice(0, -2)}es`;
  if (/(s|x|z|ch|sh)$/i.test(word)) return `${word}es`;
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
}

/** Pluralize a singular English noun for the selection summary: a label of several words pluralizes its last, and a
 *  kind label must be the singular (`'path'`), since one already plural gains another ending. */
function pluralize(noun: string, count: number): string {
  if (count === 1) return noun;
  const at = noun.search(/\S+$/);
  return at < 0 ? noun : noun.slice(0, at) + pluralWord(noun.slice(at));
}

/** Build the palette's selection summary from the ambient context. Returns
 *  `null` when no provider is in scope. */
export function describeSelection(
  ctx: { readonly selection: readonly string[]; readonly kinds?: readonly (string | undefined)[] } | null,
): string | null {
  if (ctx == null) return null;
  const n = ctx.selection.length;
  if (n === 0) return 'No selection';
  // Trimmed once, so 'Text box ' and 'Text box' are one kind, and a label of only spaces names none.
  const kinds = ctx.kinds?.map((k) => k?.trim());
  // All entries reported the same named kind?
  if (kinds && kinds.length === n) {
    const first = kinds[0];
    if (first !== undefined && first !== '' && kinds.every((k) => k === first)) {
      return `${n} ${pluralize(first, n)} selected`;
    }
  }
  return n === 1 ? '1 object selected' : `${n} objects selected`;
}
