import { getOwn, setOwn } from './ownKeys.ts';
import type * as t from '@babel/types';
import { objectOf, parseFile, prop, stringOf, uncast, type Wrappers } from './ast.ts';
import { indexProgram, scan } from './indexFile.ts';
import { type Foreign, type ForeignSpec, type ForeignStories, mayBeStory, mayCallStory, type Scope } from './nativeExports.ts';
import { isolateOf, tagsOf, viewportOf } from './storySpec.ts';
import type { Trace } from './trace.ts';
import type { ForgeKind } from './wrappers.ts';

type Kind = Exclude<keyof ForeignStories, 'specs'>;
/** What following one name found: whether it is a story, or returns one, and what its declaration's spec sets. */
type Answer = { story: boolean; spec?: ForeignSpec } | undefined;
type Ask = (kind: Kind, name: string) => Promise<Answer>;

const MAX_DEPTH = 8;
const WRAPPERS = ['meta', 'story'] as const;

/**
 * Runs `read` until it asks about no import it has not asked about before, answering each through `ask`. Reading
 * is synchronous and following an import is not, so each pass reads with what the passes before it learned.
 */
async function settled<T>(read: (foreign: Foreign) => T, ask: Ask): Promise<{ result: T; known: ForeignStories }> {
  const known: ForeignStories = { values: {}, calls: {}, reexports: {}, specs: {} };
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
      spec: (name) => getOwn(known.specs, name),
    });
    if (fresh.length === 0) return { result, known };
    for (const [kind, name] of fresh) {
      asked.add(`${kind}:${name}`);
      const found = await ask(kind, name);
      if (found !== undefined) setOwn(known[kind], name, found.story);
      if (found?.spec) setOwn(known.specs, name, found.spec);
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
  const exported = async (at: string, name: string, called: boolean, depth: number): Promise<Answer> => {
    const key = await trace.declaring(at, name);
    if (!key) return undefined;
    const kind = await kindOf(key);
    if (kind) return { story: called && kind === 'story' };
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
      scope = scan(parseFile(read(at), at), await wrappersIn(at, local));
    } catch {
      return undefined;
    }
    const node = scope.bindings.get(local);
    if (!node) return undefined;
    const { result, known } = await settled(
      (foreign) => (called ? mayCallStory : mayBeStory)(node, { ...scope, foreign }),
      asking(at, depth + 1),
    );
    const spec = result && !called ? (specOf(node, scope) ?? aliasedSpec(node, known)) : undefined;
    return { story: result, ...(spec ? { spec } : {}) };
  };

  /** The imports `local` in `at` reaches through the file's own bindings that are forge's `meta` or `story`. */
  const wrappersIn = async (at: string, local: string): Promise<Map<string, 'meta' | 'story'>> => {
    const found = new Map<string, 'meta' | 'story'>();
    const mod = trace.info(at);
    if (!mod) return found;
    const reached = new Set<string>();
    const visit = (name: string): void => {
      if (reached.has(name)) return;
      reached.add(name);
      for (const ref of mod.refs.get(name) ?? []) visit(ref);
    };
    visit(local);
    for (const name of reached) {
      const imp = mod.imports.get(name);
      if (!imp || imp.spec === '@weasel-js/forge') continue;
      const target = await trace.target(imp.spec, at);
      if (!target) continue;
      const callees = imp.imported === '*' ? WRAPPERS.map((wrapper) => [`${name}.${wrapper}`, wrapper] as const) : [[name, imp.imported] as const];
      for (const [callee, imported] of callees) {
        const key = await trace.declaring(target, imported);
        const kind = key ? await kindOf(key) : undefined;
        if (kind) found.set(callee, kind);
      }
    }
    return found;
  };

  const asking =
    (at: string, depth: number): Ask =>
    async (kind, name) => {
      const mod = trace.info(at);
      const exp = mod?.exports.get(name);
      const from = kind === 'reexports' ? (exp?.kind === 'from' ? exp : undefined) : mod?.imports.get(name);
      if (!from || from.imported === '*') return undefined;
      const target = await trace.target(from.spec, at);
      return target ? exported(target, from.imported, kind === 'calls', depth) : undefined;
    };

  // Indexing the file is what asks: it reads exactly the exports a native file's index depends on.
  try {
    const program = parseFile(read(file), file);
    return (await settled((foreign) => void indexProgram(program, file, '', wrappers, foreign), asking(file, 0))).known;
  } catch {
    return { values: {}, calls: {}, reexports: {}, specs: {} };
  }
}

/** What the declaration of an import that `node` only renames sets. */
function aliasedSpec(node: t.Node, known: ForeignStories): ForeignSpec | undefined {
  const bare = uncast(node);
  return bare?.type === 'Identifier' ? getOwn(known.specs, bare.name) : undefined;
}

/** The name, isolate, viewport, and tags a story's declaration sets on its own spec, where it sets any. */
function specOf(node: t.Node, { bindings, wrappers }: Scope): ForeignSpec | undefined {
  const spec = objectOf(node, bindings, wrappers);
  if (!spec) return undefined;
  let isolate: string | undefined;
  try {
    isolate = isolateOf(spec, bindings, wrappers, '') ?? undefined;
  } catch {
    // A reason that is not a literal is refused where the story file declares it, not here.
  }
  const name = stringOf(prop(spec, 'name', bindings, wrappers), bindings);
  const viewport = viewportOf(spec, bindings, wrappers);
  const tags = tagsOf(spec, bindings, wrappers);
  const out: ForeignSpec = {
    ...(name ? { name } : {}),
    ...(isolate === undefined ? {} : { isolate }),
    ...(viewport === undefined ? {} : { viewport }),
    ...(tags === undefined ? {} : { tags }),
  };
  return Object.keys(out).length === 0 ? undefined : out;
}
