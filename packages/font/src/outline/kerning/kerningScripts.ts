const SCRIPT_ALIASES = new Map<string, string>([
  ['bng2', 'Beng'], ['dev2', 'Deva'], ['gjr2', 'Gujr'], ['gur2', 'Guru'], ['knd2', 'Knda'],
  ['mlm2', 'Mlym'], ['mym2', 'Mymr'], ['ory2', 'Orya'], ['tml2', 'Taml'], ['tel2', 'Telu'],
  ['lao ', 'Laoo'], ['nko ', 'Nkoo'], ['vai ', 'Vaii'], ['yi  ', 'Yiii'],
]);

const SHARED = /[\p{Script=Common}\p{Script=Inherited}]/u;
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;

function scriptPattern(tag: string): RegExp | null {
  if (tag === 'kana') return KANA;
  const script = SCRIPT_ALIASES.get(tag) ?? tag.charAt(0).toUpperCase() + tag.slice(1);
  try {
    return new RegExp(`\\p{Script=${script}}`, 'u');
  } catch {
    return null;
  }
}

function patterns(tags: Iterable<string>): RegExp[] {
  return Array.from(tags, scriptPattern).filter((pattern) => pattern !== null);
}

function ownScriptCharacter(cp: number | undefined): string | null {
  if (cp === undefined) return null;
  const ch = String.fromCodePoint(cp);
  return SHARED.test(ch) ? null : ch;
}

/** An explicit empty kern feature disables pairs belonging to that script. */
export function scriptDisablesKerning(
  disabled: ReadonlySet<string>, scripts: readonly { tags: ReadonlySet<string> }[],
): (left: number | undefined, right: number | undefined) => boolean {
  const disabledPatterns = patterns(disabled);
  const covered = disabled.has('DFLT') ? patterns(scripts.flatMap(({ tags }) => [...tags])) : null;
  return (left, right) => {
    const ch = ownScriptCharacter(left) ?? ownScriptCharacter(right);
    if (ch === null) return false;
    return disabledPatterns.some((pattern) => pattern.test(ch))
      || (covered !== null && !covered.some((pattern) => pattern.test(ch)));
  };
}
