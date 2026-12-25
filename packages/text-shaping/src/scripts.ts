/**
 * Cutting text where its script changes. HarfBuzz shapes a buffer as one
 * script in one direction, so a run mixing Latin and Arabic is shaped a piece
 * at a time.
 */
import { bidiClassOf, canonicalBracket, pairedBracket } from '@weasel-js/bidi';

/**
 * Every value of the Unicode Script property through Unicode 17, but the three
 * that join their neighbors (Common, Inherited, Unknown), each as its ISO 15924
 * code: the name HarfBuzz reads, and an alias the runtime's `\p{Script=…}`
 * takes. That answers which one a character is in; a code it does not know
 * yet is skipped, and its characters join their neighbors too.
 */
export const SCRIPT_NAMES = `Latn Arab Cyrl Hani Hira Kana Hang Deva Grek Hebr Thai Beng Taml Telu Gujr Knda Mlym Guru Orya Sinh Mymr Khmr
Laoo Geor Armn Ethi Tibt Syrc Thaa Nkoo Mong Bopo Java Bali Adlm Samr Mand Cher Cans Ogam Runr Yiii Ital Goth
Dsrt Tglg Hano Buhd Tagb Limb Tale Linb Ugar Shaw Osma Cprt Brai Bugi Copt Talu Glag Tfng Sylo Xpeo Khar Xsux
Phnx Phag Sund Lepc Olck Vaii Saur Kali Rjng Lyci Cari Lydi Cham Lana Tavt Avst Egyp Bamu Lisu Mtei Armi Sarb
Prti Phli Orkh Kthi Batk Brah Cakm Merc Mero Plrd Shrd Sora Takr Aghb Bass Dupl Elba Gran Hmng Khoj Lina Mahj
Mani Mend Modi Mroo Narb Nbat Palm Pauc Perm Phlp Sidd Sind Tirh Wara Ahom Hluw Hatr Mult Hung Sgnw Bhks Marc
Newa Osge Tang Gonm Nshu Soyo Zanb Dogr Gong Maka Medf Rohg Sogd Sogo Elym Nand Hmnp Wcho Chrs Diak Kits Yezi
Cpmn Ougr Tnsa Toto Vith Kawi Nagm Gara Gukh Krai Onao Sunu Todr Tutg Sidt Tayo Berf Tols`.split(/\s+/);

/** Characters that take the script of the text around them. */
const SHARED = /^[\p{Script=Common}\p{Script=Inherited}\p{Script=Unknown}]$/u;

let tests: Map<string, RegExp> | null = null;

/** The script names this runtime knows, each with its test, in `SCRIPT_NAMES`' order. */
function scriptTests(): Map<string, RegExp> {
  if (tests) return tests;
  tests = new Map();
  for (const name of SCRIPT_NAMES) {
    try {
      tests.set(name, new RegExp(`^\\p{Script=${name}}$`, 'u'));
    } catch {
      // A script newer than this runtime's Unicode.
    }
  }
  return tests;
}

/** The script `ch` is written in, or null when it takes its neighbors'.
 *  `current` is tried first, since most characters continue the piece. */
function scriptOf(ch: string, current: string | null): string | null {
  if (SHARED.test(ch)) return null;
  // Most text is Latin, and the letters below U+0250 that are not shared are all Latin.
  if (ch.codePointAt(0)! < 0x250) return 'Latn';
  const all = scriptTests();
  if (current !== null && all.get(current)?.test(ch)) return current;
  for (const [name, test] of all) if (test.test(ch)) return name;
  return null;
}

/** One stretch of text in a single script. */
export interface ScriptPiece {
  start: number;
  end: number;
  /** Whether the script reads right to left, which HarfBuzz shapes it in. */
  rtl: boolean;
  /** The piece's script as an ISO 15924 code (`'Latn'`, `'Arab'`), or null when
   *  the text has no letter of any script. A piece a closing bracket opens may
   *  hold only shared characters and still has its opener's script. */
  script: string | null;
}

/** An open bracket still waiting for its close, and the script it opened in. */
interface Open { close: number; script: string | null }

/** Open brackets remembered at once; deeper nesting forgets the outermost. */
const MAX_OPEN = 64;

/**
 * `text` cut where its script changes, as UTF-16 spans covering all of it.
 *
 * Following UAX #24, a character every script shares (space, digits,
 * punctuation, a combining mark) stays in the piece before it, or the one after
 * it when it opens the text; a closing bracket takes the script its opening
 * bracket was in, so the `)` of `abc (שלום) def` goes with the Latin; it pairs
 * only with an opener in its own paragraph, as bidi's BD16 pairs them. A
 * piece reads right to left when the first of its script's letters with a
 * strong `Bidi_Class` is R or AL. Empty text has no pieces.
 */
export function scriptPieces(text: string): ScriptPiece[] {
  const pieces: ScriptPiece[] = [];
  const open: Open[] = [];
  /** Each script's direction, from the first of its letters with a strong class. */
  const directions = new Map<string, boolean>();
  let current: string | null = null;
  let rtl: boolean | null = null;
  let start = 0;
  let at = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    let script = scriptOf(ch, current);
    if (script === null) {
      const bracket = pairedBracket(cp);
      // Bidi pairs brackets within a paragraph (BD16), so a paragraph separator forgets every opener before it.
      if (bidiClassOf(cp) === 'B') open.length = 0;
      else if (bracket?.kind === 'open') {
        if (open.length === MAX_OPEN) open.shift();
        open.push({ close: canonicalBracket(bracket.pair), script: current });
      } else if (bracket?.kind === 'close') {
        const close = canonicalBracket(cp);
        let k = open.length - 1;
        while (k >= 0 && open[k].close !== close) k--;
        if (k >= 0) {
          script = open[k].script;
          open.length = k;
        }
      }
    }
    if (script !== null) {
      if (current === null) {
        for (const o of open) o.script ??= script;
      } else if (script !== current) {
        pieces.push({ start, end: at, rtl: rtl ?? false, script: current });
        start = at;
        rtl = null;
      }
      current = script;
      // A piece a closing bracket opens may hold none of its script's letters.
      rtl ??= directions.get(script) ?? null;
      if (rtl === null) {
        const cls = bidiClassOf(cp);
        if (cls === 'L') rtl = false;
        else if (cls === 'R' || cls === 'AL') rtl = true;
        if (rtl !== null) directions.set(script, rtl);
      }
    }
    at += ch.length;
  }
  if (at > start) pieces.push({ start, end: at, rtl: rtl ?? false, script: current });
  return pieces;
}
