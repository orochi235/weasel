/** A Mermaid gitGraph's statements as the commands they run, each with its line. */
import type { GitCommand, GitCommitType } from '@weasel-js/plot';
import { readsKey, vocabulary, type Bag, type KeyRule, type Vocabulary } from '@weasel-js/registry';
import { lineError } from '../../lineError';
import type { Statement } from '../common/lines';
import { requireNumber } from '../common/number';

const FORMAT = 'Mermaid';
const TYPES: readonly string[] = ['NORMAL', 'REVERSE', 'HIGHLIGHT'];
/** One `key: value` attribute, its value quoted or bare. */
const ATTRIBUTE = /\s*(\w+)\s*:\s*(?:"([^"]*)"|([^\s"]+))\s*/y;
/** A branch name, quoted or bare, and what follows it. */
const NAME = /^(?:"([^"]*)"|([^\s"]+))\s*(.*)$/s;

/** The attributes each statement takes, which are the only ones a commit can be read from. Mermaid refuses any other, and so does {@link attributes}. */
export const COMMIT_KEYS = vocabulary({ id: 'read', type: 'read', tag: 'read', msg: 'read' });
export const BRANCH_KEYS = vocabulary({ order: 'read' });
export const MERGE_KEYS = vocabulary({ id: 'read', tag: 'read', type: 'read' });
export const CHERRY_PICK_KEYS = vocabulary({ id: 'read', tag: 'read', parent: 'read' });

/** The attributes in `rest`, each checked against the `keys` that `kind` takes. */
function attributes<R extends Readonly<Record<string, KeyRule>>>(rest: string, kind: string, keys: Vocabulary<R>, line: number): Bag<R, string> {
  const out = new Map<string, string>();
  let at = 0;
  while (at < rest.length) {
    ATTRIBUTE.lastIndex = at;
    const m = ATTRIBUTE.exec(rest);
    if (m === null) throw lineError(FORMAT, line, `"${rest.slice(at).trim()}" is not an attribute`);
    const key = m[1]!;
    if (!readsKey(keys, key)) throw lineError(FORMAT, line, `"${key}" is not an attribute of ${kind}; it takes ${Object.keys(keys.rules).join(', ')}`);
    if (out.has(key)) throw lineError(FORMAT, line, `"${key}" is given twice`);
    out.set(key, m[2] ?? m[3]!);
    at = ATTRIBUTE.lastIndex;
  }
  return out;
}

function typeOf(value: string | undefined, line: number): { type?: GitCommitType } {
  if (value === undefined) return {};
  if (!TYPES.includes(value)) throw lineError(FORMAT, line, `"${value}" is not a commit type; it is NORMAL, REVERSE or HIGHLIGHT`);
  return { type: value as GitCommitType };
}

/** `value` as the field `name`, where a statement gives one. */
const given = <F extends string>(name: F, value: string | undefined): { [P in F]?: string } =>
  (value === undefined ? {} : { [name]: value }) as { [P in F]?: string };

function nameOf(rest: string, keyword: string, line: number): { name: string; rest: string } {
  const m = NAME.exec(rest);
  if (m === null) throw lineError(FORMAT, line, `${keyword} needs a branch name`);
  return { name: m[1] ?? m[2]!, rest: m[3]! };
}

/** One statement as its command. Throws, naming the line, on one it cannot read. */
export function commandOf({ text, line }: Statement): GitCommand {
  const m = /^(\S+)\s*(.*)$/s.exec(text)!;
  const keyword = m[1]!;
  const rest = m[2]!.trim();
  switch (keyword) {
    case 'commit': {
      const attrs = attributes(rest, 'commit', COMMIT_KEYS, line);
      return { kind: 'commit', ...given('id', attrs.get('id')), ...typeOf(attrs.get('type'), line), ...given('tag', attrs.get('tag')), ...given('message', attrs.get('msg')) };
    }
    case 'branch': {
      const { name, rest: after } = nameOf(rest, 'branch', line);
      const order = attributes(after, 'branch', BRANCH_KEYS, line).get('order');
      if (order !== undefined && !/^\d+$/.test(order)) throw lineError(FORMAT, line, `"${order}" is not an order; it is a whole number`);
      return { kind: 'branch', name, ...(order !== undefined ? { order: requireNumber(order, line) } : {}) };
    }
    case 'checkout':
    case 'switch': {
      const { name, rest: after } = nameOf(rest, keyword, line);
      if (after !== '') throw lineError(FORMAT, line, `"${after}" follows the branch name`);
      return { kind: 'checkout', name };
    }
    case 'merge': {
      const { name, rest: after } = nameOf(rest, 'merge', line);
      const attrs = attributes(after, 'merge', MERGE_KEYS, line);
      return { kind: 'merge', branch: name, ...given('id', attrs.get('id')), ...typeOf(attrs.get('type'), line), ...given('tag', attrs.get('tag')) };
    }
    case 'cherry-pick': {
      const attrs = attributes(rest, 'cherry-pick', CHERRY_PICK_KEYS, line);
      const id = attrs.get('id');
      if (id === undefined) throw lineError(FORMAT, line, 'cherry-pick needs the id of the commit it copies');
      return { kind: 'cherry-pick', id, ...given('tag', attrs.get('tag')), ...given('parent', attrs.get('parent')) };
    }
    default:
      throw lineError(FORMAT, line, `"${keyword}" is not a gitGraph statement`);
  }
}
