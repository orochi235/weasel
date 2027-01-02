/** The one setting of a Mermaid kind that its chart holds: `config: <section>: <key>` in front matter, or the same in an `init` directive. */
import { getOwn } from '@weasel-js/registry';
import { yamlValue } from './scalar';
import { titleLines, type MermaidSource } from './lines';

/** A directive's settings as JSON, Mermaid's single-quoted strings read as double-quoted ones, or null when it does not parse. */
function directiveJson(text: string): unknown {
  try {
    const quoted = text.replace(/"(?:[^"\\]|\\.)*"|'((?:[^'\\]|\\.)*)'/g, (whole, single?: string) =>
      (single !== undefined ? JSON.stringify(single.replace(/\\'/g, "'")) : whole));
    return JSON.parse(`{${quoted.replace(/^\s*(init|initialize)\s*:/, '"$1":')}}`);
  } catch {
    return null;
  }
}

const own = (o: unknown, name: string): unknown =>
  (typeof o === 'object' && o !== null && !Array.isArray(o) ? getOwn(o as Record<string, unknown>, name) : undefined);

/** Whether `json` sets nothing but `key` of `section`. */
function setsOnly(json: unknown, section: string, key: string): boolean {
  const only = (o: unknown, name: string): unknown =>
    typeof o === 'object' && o !== null && Object.keys(o).length === 1 ? getOwn(o as Record<string, unknown>, name) : undefined;
  const init = only(json, 'init') ?? only(json, 'initialize');
  return ['string', 'number'].includes(typeof only(only(init, section), key));
}

/** The text of what a parsed directive sets `key` of `section` to, `undefined` where it sets no string or number there. */
function directiveSetting(json: unknown, section: string, key: string): string | undefined {
  const v = own(own(own(json, 'init') ?? own(json, 'initialize'), section), key);
  return typeof v === 'string' || typeof v === 'number' ? String(v) : undefined;
}

/** The raw value `path` names in a block of YAML, found by indentation, and which lines lie on that path (a key the
 *  path runs through, or its end); blank and comment lines count as on it, since they set nothing. */
function yamlPath(block: string, path: readonly string[]): { raw?: string; onPath: boolean[] } {
  const stack: { indent: number; key: string }[] = [];
  let raw: string | undefined;
  const onPath = block.split('\n').map((line) => {
    const m = /^([ \t]*)("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s#][^:]*?)[ \t]*:(?:[ \t]+(.*)|[ \t]*)$/.exec(line);
    if (m === null) return line.trim() === '' || line.trim().startsWith('#');
    const indent = m[1]!.replace(/\t/g, '    ').length;
    while (stack.length > 0 && stack[stack.length - 1]!.indent >= indent) stack.pop();
    stack.push({ indent, key: yamlValue(m[2]!) });
    const keys = stack.map((k) => k.key);
    const on = keys.length <= path.length && keys.every((k, i) => k === path[i]);
    if (on && keys.length === path.length) raw = m[3] ?? '';
    return on;
  });
  return { ...(raw !== undefined ? { raw } : {}), onPath };
}

/** What `src` sets `key` of `section` to, as `parse` reads its text, a directive's over the front matter's; and `src` less the settings
 *  that set nothing else, so that only what is dropped is warned of. One `parse` answers `undefined` for is dropped. */
export function settingOf<V>(src: MermaidSource, section: string, key: string, parse: (text: string) => V | undefined): { value?: V; rest: MermaidSource } {
  let value: V | undefined;
  let { frontConfig, directives } = src;
  if (frontConfig !== undefined) {
    const { raw, onPath } = yamlPath(frontConfig, ['config', section, key]);
    if (raw !== undefined) value = parse(yamlValue(raw));
    if ((raw === undefined || value !== undefined) && onPath.every(Boolean)) frontConfig = undefined;
  }
  for (const text of src.directiveTexts) {
    const json = directiveJson(text);
    const t = directiveSetting(json, section, key);
    const given = t === undefined ? undefined : parse(t);
    if (given === undefined) continue;
    value = given;
    if (setsOnly(json, section, key)) directives--;
  }
  const { frontConfig: _f, ...base } = src;
  return { ...(value !== undefined ? { value } : {}), rest: { ...base, ...(frontConfig !== undefined ? { frontConfig } : {}), directives } };
}

/** One block of front matter setting `key` of `section` to `value`, under `title` where there is one. */
export function settingLines(title: string | undefined, section: string, key: string, value: string | number): string[] {
  const config = ['config:', `  ${section}:`, `    ${key}: ${JSON.stringify(value)}`];
  const named = titleLines(title);
  return named.length === 0 ? ['---', ...config, '---'] : [...named.slice(0, -1), ...config, '---'];
}
