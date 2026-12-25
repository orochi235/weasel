import { describe, it, expect } from 'vitest';
import { caseLocale, transformRunTexts, type TextTransform } from './textTransform';

function one(text: string, transform: TextTransform) {
  return transformRunTexts([text], [transform])[0];
}

describe('transformRunTexts', () => {
  it('leaves text alone under none', () => {
    expect(one('Hello ß', 'none')).toEqual({ text: 'Hello ß' });
  });

  it('upper- and lowercases with the full locale-independent mappings', () => {
    expect(one('straße', 'uppercase').text).toBe('STRASSE');
    expect(one('ﬁne', 'uppercase').text).toBe('FINE');
    expect(one('İx', 'lowercase').text).toBe('İx'.toLowerCase());
  });

  it('carries no source map when every code point kept its length', () => {
    expect(one('hello', 'uppercase')).toEqual({ text: 'HELLO' });
    expect(one('HELLO', 'lowercase')).toEqual({ text: 'hello' });
  });

  it('maps both halves of an expansion back to the one source character', () => {
    const out = one('aßb', 'uppercase');
    expect(out.text).toBe('ASSB');
    expect(out.srcMap).toEqual({ length: 3, starts: [0, 1, 1, 2], ends: [1, 2, 2, 3] });
  });

  it('keeps an astral code point as one source span', () => {
    // U+10428 DESERET SMALL LETTER LONG I uppercases to U+10400, both two units.
    const out = one('ß\u{10428}', 'uppercase');
    expect(out.text).toBe('SS\u{10400}');
    expect(out.srcMap).toEqual({ length: 3, starts: [0, 0, 1, 1], ends: [1, 1, 3, 3] });
  });

  it('lowercases a word-final capital sigma to final sigma', () => {
    expect(one('ΟΔΟΣ ΣΑ', 'lowercase').text).toBe('οδος σα');
  });

  it('reads final-sigma context across a run boundary', () => {
    // The sigma is word-final only if nothing cased follows — in the next run.
    const [a] = transformRunTexts(['ΟΔΟΣ', 'Α'], ['lowercase', 'none']);
    expect(a.text).toBe('οδοσ');
    const [b] = transformRunTexts(['ΟΔΟΣ', ' Α'], ['lowercase', 'none']);
    expect(b.text).toBe('οδος');
  });

  it('capitalizes the first letter unit of each word and nothing else', () => {
    expect(one('hello wORLD', 'capitalize').text).toBe('Hello WORLD');
    expect(one('(quoted) well-known', 'capitalize').text).toBe('(Quoted) Well-Known');
    expect(one('don’t', 'capitalize').text).toBe('Don’t');
  });

  it('leaves a word alone when its first unit is not a letter', () => {
    expect(one('1st place', 'capitalize').text).toBe('1st Place');
  });

  it('capitalizes to titlecase, not uppercase', () => {
    expect(one('ǆungla', 'capitalize').text).toBe('ǅungla');
    const sharp = one('ßa', 'capitalize');
    expect(sharp.text).toBe('Ssa');
    expect(sharp.srcMap).toEqual({ length: 2, starts: [0, 0, 1], ends: [1, 1, 2] });
    expect(one('ﬁne', 'capitalize').text).toBe('Fine');
  });

  it('finds word starts across runs, so a word split by styling gets one capital', () => {
    const out = transformRunTexts(['hel', 'lo world'], ['capitalize', 'capitalize']);
    expect(out.map((r) => r.text)).toEqual(['Hel', 'lo World']);
  });

  it('only transforms the runs that ask for it', () => {
    const out = transformRunTexts(['ab ', 'cd ', 'eß'], ['none', 'uppercase', 'capitalize']);
    expect(out.map((r) => r.text)).toEqual(['ab ', 'CD ', 'Eß']);
  });

  it('maps case in each run\'s language', () => {
    expect(transformRunTexts(['istanbul'], ['uppercase'], ['tr'])[0].text).toBe('İSTANBUL');
    expect(transformRunTexts(['IŞIK'], ['lowercase'], ['tr'])[0].text).toBe('ışık');
    expect(transformRunTexts(['izmir ili'], ['capitalize'], ['tr'])[0].text).toBe('İzmir İli');
    expect(transformRunTexts(['i', 'i'], ['uppercase', 'uppercase'], ['tr', 'en']).map((r) => r.text))
      .toEqual(['İ', 'I']);
  });

  it('keeps the source map true where a language changes a mapping\'s length', () => {
    // Untailored, İ lowercases to i plus a combining dot; Turkish drops the dot.
    expect(one('İx', 'lowercase').srcMap).toEqual({ length: 2, starts: [0, 0, 1], ends: [1, 1, 2] });
    expect(transformRunTexts(['İx'], ['lowercase'], ['tr'])[0]).toEqual({ text: 'ix' });
    const sharp = transformRunTexts(['aßi'], ['uppercase'], ['tr'])[0];
    expect(sharp.text).toBe('ASSİ');
    expect(sharp.srcMap).toEqual({ length: 3, starts: [0, 1, 1, 2], ends: [1, 2, 2, 3] });
  });

  it('lowercases a Turkish I and the dot after it to i when styling splits them', () => {
    const out = transformRunTexts(['I', '\u0307x'], ['lowercase', 'lowercase'], ['tr', 'tr']);
    expect(out.map((o) => o.text)).toEqual(['i', 'x']);
    expect(out[1].srcMap).toEqual({ length: 2, starts: [1], ends: [2] });
  });

  it('maps a tag Intl rejects as no language', () => {
    expect(transformRunTexts(['i'], ['uppercase'], ['not a tag!'])[0].text).toBe('I');
  });

  it('maps untagged text under the root locale, never the host default', () => {
    for (const lang of [undefined, '', 'not a tag!']) {
      expect(caseLocale(lang)).toBe('und');
      expect(transformRunTexts(['i'], ['uppercase'], [lang])[0].text).toBe('I');
    }
  });

  it('keeps final sigma in a Greek run beside a run in another language', () => {
    const out = transformRunTexts(['ΟΣ', ' ABC'], ['lowercase', 'lowercase'], ['el', 'en']);
    expect(out.map((o) => o.text)).toEqual(['ος', ' abc']);
  });

  it('drops a Turkish dot after I beside a run in another language, source map included', () => {
    const out = transformRunTexts(['I\u0307', ' X'], ['lowercase', 'lowercase'], ['tr', 'en']);
    expect(out).toEqual([{ text: 'i', srcMap: { length: 2, starts: [0], ends: [2] } }, { text: ' x' }]);
  });

  it('titlecases an uppercase digraph', () => {
    expect(one('\u01C4ungla', 'capitalize').text).toBe('\u01C5ungla');
    expect(one('\u01C7ubljana', 'capitalize').text).toBe('\u01C8ubljana');
    expect(one('\u01CAegos', 'capitalize').text).toBe('\u01CBegos');
    expect(one('\u01F1ilan', 'capitalize').text).toBe('\u01F2ilan');
  });

  it('leaves a Georgian Mkhedruli word as it is, its titlecase being itself', () => {
    expect(one('ქართული ენა', 'capitalize').text).toBe('ქართული ენა');
  });
});

describe('transformRunTexts on a long paragraph whose mapping changes length', () => {
  it('reads the pieces in time linear in the paragraph', () => {
    const word = 'άβγ ';
    const greek = word.repeat(8000);
    const turkish = 'I\u0307x '.repeat(8000);
    const t0 = performance.now();
    const up = transformRunTexts([greek], ['uppercase'], ['el'])[0];
    const low = transformRunTexts([turkish], ['lowercase'], ['tr'])[0];
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(up.text).toBe(greek.toLocaleUpperCase('el'));
    expect(low.text).toBe(turkish.toLocaleLowerCase('tr'));
    expect(low.srcMap!.starts.length).toBe(low.text.length);
  });

  it('cuts the same pieces word by word as a short paragraph read whole', () => {
    const out = transformRunTexts(['Ά́ ', 'ά'], ['uppercase', 'uppercase'], ['el', 'el']);
    expect(out.map((o) => o.text).join('')).toBe('Ά́ ά'.toLocaleUpperCase('el'));
  });
});
