import { closeOf, tokenAt } from '@weasel-js/svg';
import { blocksOf } from './cssBlocks';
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

/** Where a custom property read at a layer gets its value: a declaration there or outward, the theme, or nowhere. */
type Resolution = { readonly kind: 'declared'; readonly at: number; readonly value: string } | { readonly kind: 'theme' } | { readonly kind: 'invalid' };

/**
 * The nearest effective declaration of custom property `--name` read at layer `from`. `inherit` and `unset` (and,
 * approximately, `revert` and `revert-layer`) defer to the next element outward; `initial` gives it the guaranteed-invalid
 * value. A token declared on the pane or above is the theme's: it is reported and not followed, since the generated
 * tokens.css aliases one token to another (`--wzl-surface: var(--wzl-gray-800)`). A token declared nowhere is the theme's
 * when `defined` says the theme sets it.
 */
function resolve(layers: Layers, name: string, from: number, defined: (token: string) => boolean): Resolution {
  const token = name.startsWith(TOKEN);
  for (let i = from; i < layers.length; i++) {
    const w = layers.at(i).get(`--${name}`);
    if (!w) continue;
    const keyword = w.declaration.value.trim().toLowerCase();
    if (keyword === 'inherit' || keyword === 'unset' || keyword === 'revert' || keyword === 'revert-layer') continue;
    if (keyword === 'initial') return { kind: 'invalid' };
    if (token && i >= layers.rootAt) return { kind: 'theme' };
    return { kind: 'declared', at: i, value: w.declaration.value };
  }
  return token && defined(name.slice(TOKEN.length)) ? { kind: 'theme' } : { kind: 'invalid' };
}

/** Whether `--name` read at `from` has a valid value: one whose own `var()`s are valid or fall back to something valid. */
function isValid(layers: Layers, name: string, from: number, defined: (token: string) => boolean, visiting: ReadonlySet<string> = new Set()): boolean {
  const r = resolve(layers, name, from, defined);
  if (r.kind !== 'declared') return r.kind === 'theme';
  const key = `${r.at}:${name}`;
  // A custom property that reads itself is invalid at computed-value time.
  if (visiting.has(key)) return false;
  const inner = new Set(visiting).add(key);
  const valueValid = (text: string): boolean =>
    varsIn(text).every((ref) => isValid(layers, ref.name, r.at, defined, inner) || (ref.fallback !== null && valueValid(ref.fallback)));
  return valueValid(r.value);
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
 * A `var()`'s fallback counts only when its property is invalid there: declared nowhere and, for a token, not one
 * `defined` says the theme sets; set to `initial`; or holding a `var()` that is itself invalid with no fallback.
 */
export function tokensReadAt(target: Element, root: Element, sheets: Iterable<CSSStyleSheet>, defined: (token: string) => boolean = () => true): string[] {
  const doc = target.ownerDocument;
  const chain: Element[] = [];
  for (let el: Element | null = target; el; el = el.parentElement) chain.push(el);
  const below = chain.includes(root) ? chain.indexOf(root) : chain.length;
  const { blocks, layerRanks } = blocksOf(sheets, doc);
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
  const readVar = (layers: Layers, tag: string, ref: VarRef, from: number): void => {
    if (ref.name.startsWith(TOKEN)) names.add(ref.name.slice(TOKEN.length));
    const r = resolve(layers, ref.name, from, defined);
    if (r.kind === 'declared' && !seen.has(`${tag}${r.at}:${ref.name}`)) {
      seen.add(`${tag}${r.at}:${ref.name}`);
      for (const next of varsIn(r.value)) readVar(layers, tag, next, r.at);
    }
    if (ref.fallback !== null && !isValid(layers, ref.name, from, defined)) for (const next of varsIn(ref.fallback)) readVar(layers, tag, next, from);
  };

  const reads: { declaration: Declaration; layers: Layers; tag: string; at: number }[] = [];
  for (let i = 0; i < below; i++) for (const declaration of readsOf(cascadeOf(i, null))) reads.push({ declaration, layers: elementLayers, tag: '', at: i });
  if (below > 0) {
    const pseudos = new Set(blocks.flatMap((b) => [...pseudosIn(b.target.selector)]));
    for (const pseudo of pseudos) {
      const layers = pseudoLayers(pseudo);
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
