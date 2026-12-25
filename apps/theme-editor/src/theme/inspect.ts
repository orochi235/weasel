import { closeOf, tokenAt } from '@weasel-js/svg';
import { blocksOf, type Registration } from './cssBlocks';
import { cascadeAt, longhandExpander, readBlocks, type Cascade, type Declaration } from './cssCascade';
import { pseudosIn } from './cssMatch';

const TOKEN = 'wzl-';

/** A `var()` in a value: the custom property it reads, and the fallback text that stands in when that property is invalid. */
interface VarRef {
  readonly name: string;
  readonly fallback: string | null;
}

/** The first token of `s` from `i` that is neither space nor comment. */
function significantAt(s: string, i: number) {
  for (let t = tokenAt(s, i); t; t = tokenAt(s, t.end)) if (t.kind !== 'space' && t.kind !== 'comment') return t;
  return null;
}

/**
 * The outermost `var()`s in `value`, read by token, so one in a comment, a string or a `url()` is not one, nor is a function
 * whose name merely ends in `var`. The name is the custom property's, unescaped and without its `--`; one nested in
 * another's fallback is that fallback's own.
 */
function varsIn(value: string): VarRef[] {
  const refs: VarRef[] = [];
  for (let t = tokenAt(value, 0); t; ) {
    if (t.kind !== 'function' || t.value.toLowerCase() !== 'var') {
      t = tokenAt(value, t.end);
      continue;
    }
    const closed = closeOf(value, t.start);
    const end = closed ?? value.length;
    const inner = closed === null ? end : end - 1;
    const name = significantAt(value, t.end);
    if (name?.kind === 'ident' && name.value.startsWith('--') && name.end <= inner) {
      const after = significantAt(value, name.end);
      const comma = after !== null && after.start < inner && after.kind === 'delim' && after.value === ',';
      refs.push({ name: name.value.slice(2), fallback: comma ? value.slice(after.end, inner) : null });
      t = tokenAt(value, end);
    } else {
      t = tokenAt(value, t.end);
    }
  }
  return refs;
}

/** Cascades from the element that reads outward to the document's root; those from `rootAt` on are the pane and above. */
interface Layers {
  readonly at: (i: number) => Cascade;
  readonly length: number;
  readonly rootAt: number;
}

/**
 * What a custom property computes to at a layer: invalid (the guaranteed-invalid value), the theme's, the value a
 * declaration at layer `at` gives it, or a registration's initial value.
 */
type Resolution =
  | { readonly kind: 'invalid' }
  | { readonly kind: 'theme' }
  | { readonly kind: 'declared'; readonly at: number; readonly value: string }
  | { readonly kind: 'initial' };

const INVALID: Resolution = { kind: 'invalid' };
const DEFERS = new Set(['inherit', 'unset', 'revert', 'revert-layer']);
/** The `content` values, as `knownValue` gives them, under which a `::before` or `::after` generates no box. */
const NO_CONTENT = new Set(['none', 'normal', 'initial', 'unset']);

/**
 * One memoized answer per (layer, name) to what custom property `--name` computes to there, following CSS:
 *
 * - The nearest effective declaration wins. `inherit`, and `unset`, `revert` and `revert-layer` (approximately) on an
 *   inherited property, defer to the next element outward; `initial` gives the initial value. A property registered with
 *   `inherits: false` never looks past its own element, and running out of declarations gives the initial value.
 * - A declared value is valid when each of its `var()`s reads a valid property or falls back to something valid. Every
 *   member of a cycle is invalid whatever fallback it writes; a property outside the cycle that reads one may still fall
 *   back. An invalid value makes an unregistered property invalid, and a registered one `unset`.
 * - A token declared on the pane or above is the theme's, and so is one declared nowhere that `defined` says the theme sets:
 *   the generated tokens.css aliases one token to another (`--wzl-surface: var(--wzl-gray-800)`), which is not followed.
 */
function resolver(layers: Layers, registered: ReadonlyMap<string, Registration>, defined: (token: string) => boolean) {
  const done = new Map<string, Resolution>();
  const stack: string[] = [];
  const inCycle = new Set<string>();

  const initialOf = (name: string): Resolution => (registered.get(`--${name}`)?.initialValue != null ? { kind: 'initial' } : INVALID);

  /** What `--name` takes from the element outward of layer `i`, or what it starts from past the last one. */
  const inherited = (name: string, i: number): Resolution => {
    if (i < layers.length) return at(name, i);
    if (name.startsWith(TOKEN) && defined(name.slice(TOKEN.length))) return { kind: 'theme' };
    return initialOf(name);
  };

  /** What an invalid or `unset` value leaves `--name` with at layer `i`. */
  const unset = (name: string, i: number): Resolution => {
    const reg = registered.get(`--${name}`);
    if (!reg) return INVALID;
    return reg.inherits ? inherited(name, i + 1) : initialOf(name);
  };

  /** Resolves every property `text` reads at layer `i`, fallbacks' too, so a cycle through any of them is found whichever
   *  `var()` decides the value. */
  const resolveAll = (text: string, i: number): void => {
    for (const ref of varsIn(text)) {
      at(ref.name, i);
      if (ref.fallback !== null) resolveAll(ref.fallback, i);
    }
  };

  /** Whether `text`, a value read at layer `i`, is valid: its `var()`s each valid or falling back to something valid. */
  const valueValid = (text: string, i: number): boolean =>
    varsIn(text).every((ref) => at(ref.name, i).kind !== 'invalid' || (ref.fallback !== null && valueValid(ref.fallback, i)));

  function compute(name: string, i: number): Resolution {
    const reg = registered.get(`--${name}`);
    const w = layers.at(i).get(`--${name}`);
    if (!w) return !reg || reg.inherits ? inherited(name, i + 1) : initialOf(name);
    const keyword = w.declaration.value.trim().toLowerCase();
    if (keyword === 'inherit') return inherited(name, i + 1);
    if (DEFERS.has(keyword)) return unset(name, i);
    if (keyword === 'initial') return initialOf(name);
    if (name.startsWith(TOKEN) && i >= layers.rootAt) return { kind: 'theme' };
    resolveAll(w.declaration.value, i);
    if (inCycle.has(`${i}:${name}`) || !valueValid(w.declaration.value, i)) return unset(name, i);
    return { kind: 'declared', at: i, value: w.declaration.value };
  }

  function at(name: string, i: number): Resolution {
    const key = `${i}:${name}`;
    const known = done.get(key);
    if (known) return known;
    const open = stack.indexOf(key);
    if (open >= 0) {
      // Reached again while it is being resolved: every property from there to here is in a cycle.
      for (const member of stack.slice(open)) inCycle.add(member);
      return INVALID;
    }
    stack.push(key);
    const got = compute(name, i);
    stack.pop();
    done.set(key, got);
    return got;
  }

  return at;
}

/** The declarations in force on one cascade that ordinary properties read, each once though it wins several longhands. */
const readsOf = (cascade: Cascade): Declaration[] => [
  ...new Set([...cascade].filter(([longhand]) => !longhand.startsWith('--')).map(([, w]) => w.declaration)),
];

/**
 * Every `--wzl-*` token read by a stylesheet or style attribute declaration in force on `target`, one of its pseudo-elements,
 * or an element between it and `root` (exclusive), in source order. Only the declaration the cascade picks for each
 * element and longhand counts. A custom property counts only through a property that reads it, as a component's
 * `--btn-radius: var(--wzl-button-radius)` does through `border-radius: var(--btn-radius)`, and holds what its nearest
 * effective declaration on that element or an ancestor gives it, `root` and above included, since it inherits past the pane.
 * A custom property's value is followed only when it is valid, and a `var()`'s fallback only when its property is invalid
 * there, as `resolver` decides.
 */
export function tokensReadAt(target: Element, root: Element, sheets: Iterable<CSSStyleSheet>, defined: (token: string) => boolean = () => true): string[] {
  const doc = target.ownerDocument;
  const chain: Element[] = [];
  for (let el: Element | null = target; el; el = el.parentElement) chain.push(el);
  const below = chain.includes(root) ? chain.indexOf(root) : chain.length;
  const { blocks, layerRanks, registered } = blocksOf(sheets, doc);
  const { read, nextOrder } = readBlocks(blocks);
  const longhands = longhandExpander(doc);
  const cascades = new Map<string, Cascade>();
  const cascadeOf = (i: number, pseudo: string | null): Cascade => {
    const key = `${pseudo ?? ''}@${i}`;
    let got = cascades.get(key);
    if (!got) cascades.set(key, (got = cascadeAt(chain[i]!, pseudo, read, layerRanks, longhands, nextOrder)));
    return got;
  };
  const elementLayers: Layers = { at: (i) => cascadeOf(i, null), length: chain.length, rootAt: below };
  // A pseudo-element's cascade comes first, then the target's it inherits from, and on outward.
  const pseudoLayers = (pseudo: string): Layers => ({ at: (i) => (i === 0 ? cascadeOf(0, pseudo) : cascadeOf(i - 1, null)), length: chain.length + 1, rootAt: below + 1 });

  const names = new Set<string>();
  const seen = new Set<string>();
  const resolvers = new Map<Layers, ReturnType<typeof resolver>>();
  const resolveIn = (layers: Layers) => {
    let got = resolvers.get(layers);
    if (!got) resolvers.set(layers, (got = resolver(layers, registered, defined)));
    return got;
  };
  /** Lists what `ref`, read at layer `from`, reads: its token, the valid value it computes to, or else its fallback. */
  const readVar = (layers: Layers, tag: string, ref: VarRef, from: number): void => {
    if (ref.name.startsWith(TOKEN)) names.add(ref.name.slice(TOKEN.length));
    const r = resolveIn(layers)(ref.name, from);
    if (r.kind === 'declared' && !seen.has(`${tag}${r.at}:${ref.name}`)) {
      seen.add(`${tag}${r.at}:${ref.name}`);
      for (const next of varsIn(r.value)) readVar(layers, tag, next, r.at);
    }
    if (r.kind === 'invalid' && ref.fallback !== null) for (const next of varsIn(ref.fallback)) readVar(layers, tag, next, from);
  };

  /** What `value`, read at layer `from`, comes to where that is known: lowercased, a lone `var()` followed to the value
   *  its property holds or to its fallback, and `unset` where neither is valid; null where it is not known. */
  const knownValue = (layers: Layers, value: string, from: number, depth = 0): string | null => {
    const text = value.trim();
    const refs = varsIn(text);
    if (refs.length === 0) return text.toLowerCase();
    const ref = refs[0]!;
    if (refs.length > 1 || depth > 32 || !/^var\(/i.test(text) || closeOf(text, 0) !== text.length) return null;
    const r = resolveIn(layers)(ref.name, from);
    if (r.kind === 'declared') return knownValue(layers, r.value, r.at, depth + 1);
    if (r.kind === 'invalid') return ref.fallback === null ? 'unset' : knownValue(layers, ref.fallback, from, depth + 1);
    return null;
  };
  /** Whether a pseudo-element generates a box: a `::before` or `::after` needs a `content` other than `none` or `normal`
   *  and a `display` other than `none`. One that may or may not apply (an `@container` rule) never hides a box, and a
   *  value that cannot be known counts as one that makes it. */
  const generatesBox = (pseudo: string, layers: Layers): boolean => {
    if (pseudo !== '::before' && pseudo !== '::after') return true;
    const cascade = layers.at(0);
    const content = cascade.get('content');
    if (!content) return false;
    if (!content.tentative && NO_CONTENT.has(knownValue(layers, content.declaration.value, 0) ?? '')) return false;
    const display = cascade.get('display');
    return !display || display.tentative || knownValue(layers, display.declaration.value, 0) !== 'none';
  };

  const reads: { declaration: Declaration; layers: Layers; tag: string; at: number }[] = [];
  for (let i = 0; i < below; i++) for (const declaration of readsOf(cascadeOf(i, null))) reads.push({ declaration, layers: elementLayers, tag: '', at: i });
  if (below > 0) {
    const pseudos = new Set(blocks.flatMap((b) => [...pseudosIn(b.target.selector)]));
    for (const pseudo of pseudos) {
      const layers = pseudoLayers(pseudo);
      if (!generatesBox(pseudo, layers)) continue;
      for (const declaration of readsOf(layers.at(0))) reads.push({ declaration, layers, tag: pseudo, at: 0 });
    }
  }
  reads.sort((a, b) => a.declaration.order - b.declaration.order);
  for (const { declaration, layers, tag, at } of reads) for (const ref of varsIn(declaration.value)) readVar(layers, tag, ref, at);
  return [...names];
}

export function documentSheets(doc: Document = document): CSSStyleSheet[] {
  return [...Array.from(doc.styleSheets), ...(doc.adoptedStyleSheets ?? [])];
}
