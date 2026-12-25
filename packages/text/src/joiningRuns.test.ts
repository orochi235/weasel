import { expect, test } from 'vitest';
import { joiningContext, joiningRuns, joinsNext } from './joiningRuns';

test('an Arabic word breaks after each letter that joins only the one before it', () => {
  // seen, lam, alef, meem: alef does not join the letter after it.
  expect(joiningRuns([...'سلام'])).toEqual(['سلا', 'م']);
  expect(joiningRuns([...'بيروت'])).toEqual(['بير', 'و', 'ت']);
});

test('a space, a Latin letter or a Hebrew one joins nothing', () => {
  expect(joiningRuns([...'بب ab אב'])).toEqual(['بب', ' ', 'a', 'b', ' ', 'א', 'ב']);
});

test('a lone letter is a run of its own', () => {
  expect(joiningRuns(['ب'])).toEqual(['ب']);
});

test('a letter carrying marks joins as its base does', () => {
  expect(joiningRuns(['بَ', 'تِ', ' '])).toEqual(['بَتِ', ' ']);
});

test('a zero-width non-joiner ends the run', () => {
  // Persian mi-khaham: meem, yeh + ZWNJ, kheh, alef, heh, meem.
  expect(joiningRuns(['م', 'ی‌', 'خ', 'ا', 'ه', 'م'])).toEqual(['می‌', 'خا', 'هم']);
});

test('a tatweel joins on both sides', () => {
  expect(joiningRuns([...'بـب'])).toEqual(['بـب']);
});

test('Syriac and N\'Ko join too', () => {
  // olaph is right-joining, beth dual-joining.
  expect(joiningRuns([...'ܒܐܒ'])).toEqual(['ܒܐ', 'ܒ']);
  expect(joiningRuns([...'ߒߞߏ'])).toEqual(['ߒߞߏ']);
});

test('a format character the Unicode data lists as non-joining breaks the letters around it', () => {
  // U+0600 ARABIC NUMBER SIGN is Cf, but ArabicShaping.txt makes it U, not transparent.
  expect(joiningRuns(['ب', '؀١', 'ب'])).toEqual(['ب', '؀١', 'ب']);
  expect(joiningRuns(['ب', '⁧', 'ب'])).toEqual(['ب', '⁧', 'ب']);
});

test('a zero-width joiner joins its letter to the next, whatever the letter', () => {
  // alef + ZWJ, then beh: alef joins nothing ahead, but the joiner it carries does.
  expect(joiningRuns(['ا‍', 'ب'])).toEqual(['ا‍ب']);
});

const contexts = (...texts: string[]) => texts.map((_, i) => joiningContext(texts.map((text) => ({ text })), i));

test('a run is given the letter it joins on each side, and nothing where none joins', () => {
  expect(contexts('بب', 'ب', 'بب')).toEqual([
    { before: '', after: 'ب' }, { before: 'ب', after: 'ب' }, { before: 'ب', after: '' },
  ]);
  // Alef joins only the letter before it.
  expect(contexts('ل', 'ا', 'ل')).toEqual([{ before: '', after: 'ا' }, { before: 'ل', after: '' }, undefined]);
  expect(contexts('ab', 'c\u00ad', 'd')).toEqual([undefined, undefined, undefined]);
  expect(contexts('ب ', 'ب', '\nب')).toEqual([undefined, undefined, undefined]);
});

test('marks between two runs\' letters are passed over, a mark of its own and empty runs included', () => {
  expect(contexts('بَ', '', 'َ', 'َب')).toEqual([
    { before: '', after: 'ب' }, undefined, undefined, { before: 'ب', after: '' },
  ]);
});

test('a zero-width non-joiner at the boundary keeps the letters apart, and a joiner joins them', () => {
  expect(contexts('ب\u200c', 'ب')).toEqual([undefined, undefined]);
  expect(contexts('ب', '\u200cب')).toEqual([undefined, undefined]);
  expect(contexts('ا\u200d', 'ب')).toEqual([{ before: '', after: 'ب' }, { before: '\u200d', after: '' }]);
});

test('a letter outside the BMP is read whole from either side', () => {
  // Adlam alif, dual-joining.
  expect(contexts('\u{1E900}', '\u{1E900}')).toEqual([{ before: '', after: '\u{1E900}' }, { before: '\u{1E900}', after: '' }]);
});

test('joinsNext says which letters join the next, across the marks between', () => {
  expect(joinsNext([...'سلام'])).toEqual([true, true, false, false]);
  expect(joinsNext(['ب', '\u064e', 'ت', ' '])).toEqual([true, true, false, false]);
  expect(joinsNext(['م', 'ی\u200c', 'خ'])).toEqual([true, false, false]);
});
