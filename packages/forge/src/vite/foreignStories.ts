import { getOwn, setOwn } from './ownKeys.ts';
import type * as t from '@babel/types';
import { parseFile, type Wrappers } from './ast.ts';
import { indexProgram, scan } from './indexFile.ts';
import { type Foreign, type ForeignAnswer, type ForeignStories, type Scope } from './nativeExports.ts';
import { calledFields, fieldsOf } from './specReader.ts';
import { BRANDS, brandOf, callBrand } from './storyBrand.ts';
import type { Trace } from './trace.ts';
import type { ForgeKind } from './wrappers.ts';

type Kind = keyof ForeignStories;
type Answer = ForeignAnswer | undefined;
type Ask = (kind: Kind, name: string) => Promise<Answer>;

const MAX_DEPTH = 8;

/**
 * Runs `read` until it asks about no import it has not asked about before, answering each through `ask`. Reading
 * is synchronous and following an import is not, so each pass reads with what the passes before it learned.
 */
async function settled<T>(read: (foreign: Foreign) => T, ask: Ask): Promise<{ result: T; known: ForeignStories }> {
  const known: ForeignStories = { values: {}, calls: {}, reexports: {} };
  const asked = new Set<string>();
  for (;;) {
    const fresh: [Kind, string][] = [];
    const answer = (kind: Kind) => (name: string) => {
      if (!asked.has(`${kind}:${name}`)) fresh.push([kind, name]);
      return getOwn(known[kind], name);
    };
    const result = read({
      value: answer('values'),
      call: answer('calls'),
      reexport: answer('reexports'),
    });
    if (fresh.length === 0) return { result, known };
    for (const [kind, name] of fresh) {
      asked.add(`${kind}:${name}`);
      const found = await ask(kind, name);
      if (found) setOwn(known[kind], name, found);
    }
  }
}

/**
 * What the imports a native story file's exports rest on are: a story, a function that returns one, or neither.
 * `kindOf` says which bindings are forge's `meta` and `story`, by declaring `file#local`; `wrappers` are the file's
 * callees already found to be those.
 */
export async function foreignStories(
  file: string,
  wrappers: Wrappers,
  kindOf: ForgeKind,
  trace: Trace,
  read: (file: string) => string,
): Promise<ForeignStories> {
  const answers = new Map<string, Promise<Answer>>();

  /** Whether the binding `at` exports as `name` is a story, or, `called`, returns one. */
  const exported = async (at: string, name: string, called: boolean, depth: number, members?: readonly string[]): Promise<Answer> => {
    const key = await trace.declaring(at, name, members);
    if (!key) return undefined;
    const kind = await kindOf(key);
    if (kind) return called ? { brand: BRANDS[kind], wraps: kind } : { brand: BRANDS.none };
    if (depth > MAX_DEPTH) return undefined;
    // Keyed by depth too: a walk asks only deeper, so it never waits on its own answer, and what the depth limit cut
    // short at one depth is not reused at a shallower one.
    const memo = `${key}:${called}:${depth}`;
    if (!answers.has(memo)) answers.set(memo, declared(key, called, depth));
    return answers.get(memo);
  };

  const declared = async (key: string, called: boolean, depth: number): Promise<Answer> => {
    const at = key.slice(0, key.lastIndexOf('#'));
    const local = key.slice(at.length + 1);
    let scope: Scope;
    try {
      scope = scan(parseFile(read(at), at), new Map());
    } catch {
      return undefined;
    }
    const node = scope.bindings.get(local);
    if (!node) return undefined;
    return (await settled((foreign) => answerFor(node, called, { ...scope, foreign }), asking(at, depth + 1))).result;
  };

  const asking =
    (at: string, depth: number): Ask =>
    async (kind, name) => {
      const mod = trace.info(at);
      const exp = mod?.exports.get(name);
      const [root = '', member] = kind === 'reexports' ? [name] : name.split('.');
      const from = kind === 'reexports' ? (exp?.kind === 'from' ? exp : undefined) : mod?.imports.get(root);
      if (!from || (from.imported === '*' && member === undefined)) return undefined;
      const target = await trace.target(from.spec, at);
      return target ? exported(target, from.imported === '*' ? member! : from.imported, kind === 'calls', depth, member !== undefined && from.imported !== '*' ? [member] : undefined) : undefined;
    };

  let program: ReturnType<typeof parseFile>;
  try {
    program = parseFile(read(file), file);
  } catch {
    return { values: {}, calls: {}, reexports: {} };
  }
  // Indexing the file is what asks: it reads exactly the exports a native file's index depends on.
  const index = (foreign: Foreign) => {
    try {
      indexProgram(program, file, '', wrappers, foreign);
    } catch {
      // What it asked before it refused the file still counts: indexing it for real then refuses it too.
    }
  };
  return (await settled(index, asking(file, 0))).known;
}

/** What `node`, a declaration in a helper, is: a story and what it sets, or, `called`, a function handing one back. */
function answerFor(node: t.Node, called: boolean, scope: Scope): ForeignAnswer {
  const brand = (called ? callBrand : brandOf)(node, scope);
  const fields = (called ? calledFields : fieldsOf)(node, scope);
  return { brand, ...(fields && Object.keys(fields).length > 0 ? { fields } : {}) };
}
