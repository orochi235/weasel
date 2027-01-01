import { commentEnd } from './wgslLexer';
import { directivesEnd } from './wgslModule';

/** WGSL source with every comment blanked in place. */
export function stripWgslComments(src: string): string {
  let out = '';
  let from = 0;
  for (let i = src.indexOf('/'); i >= 0; i = src.indexOf('/', i)) {
    const end = commentEnd(src, i);
    if (end === i) {
      i++;
      continue;
    }
    out += src.slice(from, i) + src.slice(i, end).replace(/[^\r\n]/g, ' ');
    from = i = end;
  }
  return out + src.slice(from);
}

/**
 * The directives (`enable`, `requires`, `diagnostic(…)`) opening each of `sources`, with the comments among them, and
 * each source after them. A module's directives must precede every declaration, so an assembler that puts its own
 * declarations ahead of a user's code emits these first.
 */
export function liftDirectives(...sources: string[]): { directives: string; bodies: string[] } {
  let directives = '';
  const bodies = sources.map((src) => {
    const end = directivesEnd(src);
    if (end > 0) directives += `${src.slice(0, end)}\n`;
    return src.slice(end);
  });
  return { directives, bodies };
}
