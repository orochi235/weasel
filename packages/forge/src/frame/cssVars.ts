import type { CssVarReport } from '../protocol/messages';
import { openRootsIn } from '../styles/openRoots';
import { cssRulesOf, sheetsOf } from '../styles/styleSheets';
import { usedCssVars } from './cssVarUse';
import { varRefs } from './cssVarSyntax';
import { isSafeOverride } from './safeOverride';

const collect = (text: string, names: Set<string>) => void varRefs(text, names);

/** A grouping rule's text holds its children's; an `@import` holds only its URL, so its sheet is read too. */
function walkRules(sheet: CSSStyleSheet, names: Set<string>): void {
  const rules = cssRulesOf(sheet);
  if (!rules) return;
  for (const rule of Array.from(rules)) {
    const imported = (rule as CSSRule & { styleSheet?: CSSStyleSheet | null }).styleSheet;
    if (imported) walkRules(imported, names);
    else collect(rule.cssText, names);
  }
}

/**
 * Every custom property the document references with `var()`, from inline styles and stylesheet rules — computed
 * styles have already substituted the reference away — each marked with whether the story under `root` uses it.
 * Values resolve on `target`, then on `root`, then on the first element under it that declares one.
 */
export function scanCssVars(
  doc: Document,
  overridden: (name: string) => boolean = () => false,
  root: Element = doc.documentElement,
  tokens: readonly string[] = [],
  target = root,
  shadows = openRootsIn(root),
): CssVarReport[] {
  const names = cssVarNames(doc, shadows);

  const values = resolveValues(doc, names, root, target, shadows);
  const used = usedCssVars(doc, root, shadows);
  const referenced = [...names].map((name) => ({ name, value: values.get(name) ?? '', overridden: overridden(name), used: used.has(name) }));
  return [...referenced, ...unreferencedTokens(doc, tokens, names, overridden, root, target)].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/**
 * Each of `tokens` that nothing in `referenced` names and that the override target or root gives a value.
 */
export function unreferencedTokens(
  doc: Document,
  tokens: readonly string[],
  referenced: ReadonlySet<string>,
  overridden: (name: string) => boolean,
  root: Element,
  target = root,
): CssVarReport[] {
  const view = doc.defaultView;
  if (!view || tokens.length === 0) return [];
  const style = view.getComputedStyle(target);
  const fallback = target === root ? style : view.getComputedStyle(root);
  return tokens.flatMap((name) => {
    if (referenced.has(name)) return [];
    const value = style.getPropertyValue(name).trim() || fallback.getPropertyValue(name).trim();
    return value ? [{ name, value, overridden: overridden(name), used: false, unreferenced: true }] : [];
  });
}

/** Every custom property the document references with `var()`, from inline styles and stylesheet rules, imports followed. */
export function cssVarNames(doc: Document, shadows = openRootsIn(doc.documentElement)): Set<string> {
  const names = new Set<string>();
  for (const tree of [doc, ...shadows]) {
    for (const el of tree.querySelectorAll('[style]')) collect(el.getAttribute('style') ?? '', names);
    for (const sheet of sheetsOf(tree)) walkRules(sheet, names);
  }
  return names;
}

function resolveValues(doc: Document, names: Iterable<string>, root: Element, target: Element, shadows: readonly ShadowRoot[]): Map<string, string> {
  const view = doc.defaultView;
  const values = new Map<string, string>();
  if (!view) return values;
  const own = view.getComputedStyle(target);
  const fallback = target === root ? own : view.getComputedStyle(root);
  const missing: string[] = [];
  for (const name of names) {
    const value = own.getPropertyValue(name).trim() || fallback.getPropertyValue(name).trim();
    if (value) values.set(name, value);
    else missing.push(name);
  }
  const under = root === doc.documentElement ? (doc.body ?? root) : root;
  for (const el of missing.length > 0 ? valueCandidates(under, root, shadows) : []) {
    const style = view.getComputedStyle(el);
    for (let i = missing.length - 1; i >= 0; i--) {
      const value = style.getPropertyValue(missing[i]!).trim();
      if (!value) continue;
      values.set(missing[i]!, value);
      missing.splice(i, 1);
    }
    if (missing.length === 0) break;
  }
  return values;
}

function* valueCandidates(under: Element, root: Element, shadows: readonly ShadowRoot[]): Iterable<Element> {
  if (under !== root) yield under;
  yield* under.querySelectorAll('*');
  for (const shadow of shadows) yield* shadow.querySelectorAll('*');
}

/** Custom properties' values, resolved the way `scanCssVars` resolves each; a name that resolves to nothing is absent. */
export function resolveCssVars(doc: Document, names: Iterable<string>, root: Element = doc.documentElement, target = root, shadows = openRootsIn(root)): Map<string, string> {
  return resolveValues(doc, names, root, target, shadows);
}

export interface Overrides {
  set(name: string, value: string | null): void;
  has(name: string): boolean;
  target(root: Element): Element;
  takeReferenceChange(): boolean;
  /** Whether `node` is the override style element or inside it. */
  owns(node: Node): boolean;
  dispose(): void;
}

/**
 * Custom property overrides as one rule on `scope`, kept last in `<head>`. `:not(#fg-overrides)` adds an ID's weight
 * without `!important`, so the rule outranks a theme's attribute selectors; a stylesheet that lands after it sends
 * the element back to the end.
 */
export function createOverrides(doc: Document, scope = ':root'): Overrides {
  const values = new Map<string, string>();
  const accepted = new Map<string, string>();
  let referencesChanged = false;
  const style = doc.createElement('style');
  style.setAttribute('data-fg-overrides', '');

  // Another instance's style counts as last place too, or two instances would take turns moving forever.
  const keepLast = () => {
    if (style.parentNode === doc.head) {
      let next = style.nextElementSibling;
      while (next?.hasAttribute('data-fg-overrides')) next = next.nextElementSibling;
      if (next === null) return;
    }
    doc.head.append(style);
  };
  const selector = `:is(${scope}):not(#fg-overrides)`;
  /** Each declaration goes through the rule's own CSSOM, which drops what the browser would not take as one value,
   *  and the text is written back from what it kept; an override that could close the rule is never offered. */
  const write = () => {
    accepted.clear();
    style.textContent = values.size > 0 ? `${selector} {}` : '';
    const rule = style.sheet?.cssRules[0] as CSSStyleRule | undefined;
    if (!rule) return;
    for (const [name, value] of values) if (isSafeOverride(name, value)) rule.style.setProperty(name, value);
    const decls = [...values.keys()].flatMap((name) => {
      const value = rule.style.getPropertyValue(name).trim();
      if (!value || !isSafeOverride(name, value)) return [];
      accepted.set(name, value);
      return [`  ${name}: ${value};`];
    });
    style.textContent = decls.length > 0 ? `${selector} {\n${decls.join('\n')}\n}\n` : '';
  };

  keepLast();
  const observer = typeof MutationObserver === 'undefined' ? null : new MutationObserver(keepLast);
  observer?.observe(doc.head, { childList: true });

  return {
    set(name, value) {
      const previous = accepted.get(name);
      if (value === null) values.delete(name);
      else values.set(name, value);
      write();
      const next = accepted.get(name);
      referencesChanged ||= previous !== next && (varRefs(previous ?? '').size > 0 || varRefs(next ?? '').size > 0);
    },
    takeReferenceChange() {
      const changed = referencesChanged;
      referencesChanged = false;
      return changed;
    },
    has: (name) => accepted.has(name),
    target: (root) => (root.matches(selector) ? root : (root.querySelector(selector) ?? root)),
    owns: (node) => style.contains(node),
    dispose() {
      observer?.disconnect();
      style.remove();
    },
  };
}
