/** WGSL source with every comment blanked in place: a line comment to its line's end, and a block comment to the
 *  close that matches its open, since WGSL block comments nest. */
export function stripWgslComments(src: string): string {
  let out = '';
  let from = 0;
  for (let i = 0; i < src.length;) {
    if (src[i] !== '/' || (src[i + 1] !== '/' && src[i + 1] !== '*')) {
      i++;
      continue;
    }
    const start = i;
    out += src.slice(from, start);
    if (src[i + 1] === '/') {
      const end = src.indexOf('\n', i);
      i = end < 0 ? src.length : end;
    } else {
      i = blockCommentEnd(src, i);
    }
    out += src.slice(start, i).replace(/[^\r\n]/g, ' ');
    from = i;
  }
  return out + src.slice(from);
}

export function wgslReaderSource(src: string): string {
  return stripWgslComments(src).replace(/@\s+(?=\w)/g, '@');
}

/** The pattern of any run of attributes, each `@name` with or without arguments, and the space after each. */
export const WGSL_ATTRIBUTES = String.raw`(?:@\w+\s*(?:\([^)]*\))?\s*)*`;

/** A WGSL integer literal's pattern: decimal or hex, with an optional `i` or `u` suffix. */
export const WGSL_INT = String.raw`(?:0[xX][0-9a-fA-F]+|\d+)[iu]?`;

/** A WGSL integer literal, `16`, `16u`, `0x10` or `0x10i`, as a number; `undefined` for anything else. */
export function wgslInt(s: string): number | undefined {
  if (!new RegExp(`^${WGSL_INT}$`).test(s)) return undefined;
  const digits = s.replace(/[iu]$/, '');
  return /^0[xX]/.test(digits) ? parseInt(digits.slice(2), 16) : parseInt(digits, 10);
}

/** The `{`…`}` depth of `src` at each of `at`, given in ascending order. */
function braceDepths(src: string, at: readonly number[]): number[] {
  const out: number[] = [];
  let depth = 0;
  let i = 0;
  for (const pos of at) {
    for (; i < pos; i++) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}') depth--;
    }
    out.push(depth);
  }
  return out;
}

/** Every module-scope `const` of `src`, comments stripped, given an integer literal. */
export function moduleConsts(src: string): Map<string, number> {
  const consts = new Map<string, number>();
  const matches = [...src.matchAll(new RegExp(String.raw`\bconst\s+(\w+)\s*(?::\s*\w+\s*)?=\s*(${WGSL_INT})\s*;`, 'g'))];
  const depth = braceDepths(src, matches.map((m) => m.index));
  matches.forEach((m, i) => {
    if (depth[i] === 0) consts.set(m[1], wgslInt(m[2])!);
  });
  return consts;
}

/** An integer attribute's argument, a literal or a module-scope const, as a number. */
export function attributeInt(attr: string, arg: string | undefined, consts: ReadonlyMap<string, number>): number {
  const s = (arg ?? '').trim();
  const n = wgslInt(s) ?? consts.get(s);
  if (n === undefined) throw new Error(`WGSL: cannot read ${attr.trim()}; give it a literal or a module-scope const`);
  return n;
}

/** Where the block comment opening at `open` closes, past any it nests. */
function blockCommentEnd(src: string, open: number): number {
  let i = open + 2;
  for (let depth = 1; depth > 0 && i < src.length;) {
    if (src.startsWith('/*', i)) {
      depth++;
      i += 2;
    } else if (src.startsWith('*/', i)) {
      depth--;
      i += 2;
    } else {
      i++;
    }
  }
  return i;
}

const DIRECTIVE = /^(?:(?:enable|requires)\b|diagnostic\s*\()[^;]*;/;

/**
 * The directives (`enable`, `requires`, `diagnostic(…)`) opening each of `sources`, with the comments among them, and
 * each source after them. A module's directives must precede every declaration, so an assembler that puts its own
 * declarations ahead of a user's code emits these first.
 */
export function liftDirectives(...sources: string[]): { directives: string; bodies: string[] } {
  let directives = '';
  const bodies = sources.map((src) => {
    const blanked = stripWgslComments(src);
    let end = 0;
    for (;;) {
      const at = end + (/^\s*/.exec(blanked.slice(end))?.[0].length ?? 0);
      const m = DIRECTIVE.exec(blanked.slice(at));
      if (!m) break;
      end = at + m[0].length;
    }
    if (end > 0) directives += `${src.slice(0, end)}\n`;
    return src.slice(end);
  });
  return { directives, bodies };
}
