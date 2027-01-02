import { foldKey } from '@weasel-js/gestures';

/** A layout's rows: the US keys, and what each types there in turn. A key that types two characters needs the array. */
type Layout = readonly (readonly [us: string, typed: string | readonly string[]])[];

const CYRILLIC: Layout = [
  // Russian ЙЦУКЕН.
  ['`qwertyuiop[]', 'ёйцукенгшщзхъ'],
  ["asdfghjkl;'", 'фывапролджэ'],
  ['zxcvbnm,.', 'ячсмитьбю'],
  // The keys Ukrainian, then Belarusian, put another letter on.
  ["s]'\\", 'іїєґ'],
  ['bo', 'іў'],
];

const GREEK: Layout = [
  ['wertyuiop', 'ςερτυθιοπ'],
  ['asdfghjkl', 'ασδφγηξκλ'],
  ['zxcvbnm', 'ζχψωβνμ'],
];

const HEBREW: Layout = [
  ['ertyuiop', 'קראטוןםפ'],
  ['asdfghjkl;', 'שדגכעיחלךף'],
  ['zxcvbnm,.', 'זסבהנמצתץ'],
];

const ARABIC: Layout = [
  ['`qwertyuiop[]', 'ذضصثقفغعهخحجد'],
  ["asdfghjkl;'", 'شسيبلاتنمكط'],
  ['zxcvnm,./', 'ئءؤرىةوزظ'],
  // With Shift.
  ['yhn', 'إأآ'],
  ['bgtb', ['لا', 'لأ', 'لإ', 'لآ']],
];

function keysByLetter(layouts: readonly Layout[]): ReadonlyMap<string, readonly string[]> {
  const out = new Map<string, string[]>();
  for (const [us, typed] of layouts.flat()) {
    const letters = [...typed];
    for (const [i, key] of [...us].entries()) {
      const letter = foldKey(letters[i]!);
      const keys = out.get(letter);
      if (keys === undefined) out.set(letter, [key]);
      else keys.push(key);
    }
  }
  return out;
}

const US_KEYS = keysByLetter([CYRILLIC, GREEK, HEBREW, ARABIC]);

/** The US-layout keys that type a case equivalent of `letter` on the common Cyrillic (Russian, Ukrainian, Belarusian), Greek,
 *  Hebrew and Arabic layouts: the key a browser takes the press for. None for any other character. */
export function usKeysTyping(letter: string): readonly string[] {
  return US_KEYS.get(foldKey(letter)) ?? [];
}
