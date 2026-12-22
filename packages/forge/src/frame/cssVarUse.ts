const VAR_REF = /var\(\s*(--[\w-]+)/g;
const CUSTOM_DECL = /^\s*(--[\w-]+)\s*:/;
const DECLARATION_TOKEN = /\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]|[()[\]{};]/g;
// A selector naming a pseudo-element, or a state the pointer or focus has to be in, matches no element at rest.
const RESTLESS = /::?(?:before|after|first-line|first-letter|marker|placeholder|selection|backdrop|file-selector-button)\b|::[\w-]+(?:\([^)]*\))?|:(?:hover|active|focus-visible|focus-within|focus|visited|target)\b/g;
const STYLE_RULE = 1;

/** Every custom property `text` reads with `var()`. */
export function varRefs(text: string, into: Set<string> = new Set()): Set<string> {
  if (!text.includes('var(')) return into;
  for (const [, name] of text.matchAll(VAR_REF)) into.add(name!);
  return into;
}

/** Where a selector lands relative to the story: on it or inside it, or on an ancestor whose declarations it inherits. */
interface Reach {
  readonly within: boolean;
  readonly above: boolean;
}

function possibleSelector(selector: string): string {
  const functions: { start: number; negative: boolean }[] = [];
  const relaxed: { start: number; end: number }[] = [];
  const tokens = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]|:not\(|[()]/gi;
  for (const token of selector.matchAll(tokens)) {
    const [value] = token;
    if (value.endsWith('(') && (value === '(' || value.toLowerCase() === ':not(')) {
      functions.push({ start: token.index, negative: value !== '(' });
    } else if (value === ')') {
      const opened = functions.pop();
      if (!opened?.negative) continue;
      const end = token.index + 1;
      const original = selector.slice(opened.start, end);
      if (original.replace(RESTLESS, '') === original) continue;
      while ((relaxed.at(-1)?.start ?? -1) > opened.start) relaxed.pop();
      relaxed.push({ start: opened.start, end });
    }
  }
  for (const { start, end } of relaxed.reverse()) {
    selector = `${selector.slice(0, start)}:is(*)${selector.slice(end)}`;
  }
  return selector.replace(RESTLESS, '').trim() || '*';
}

function reach(selector: string, root: Element): Reach {
  const resting = possibleSelector(selector);
  try {
    return { within: root.matches(resting) || root.querySelector(resting) !== null, above: root.parentElement?.closest(resting) != null };
  } catch {
    // A selector the engine can't query is kept rather than lost.
    return { within: true, above: true };
  }
}

function* declarations(block: string): Iterable<string> {
  let depth = 0;
  let start = 0;
  for (const token of block.matchAll(DECLARATION_TOKEN)) {
    const [value] = token;
    if (value === '(' || value === '[' || value === '{') depth++;
    else if (value === ')' || value === ']' || value === '}') depth--;
    else if (value === ';' && depth === 0) {
      yield block.slice(start, token.index);
      start = token.index + 1;
    }
  }
  yield block.slice(start);
}

/** A declaration block split into what it defines and the custom properties its other declarations read. */
function readBlock(block: string, defs: Map<string, Set<string>>, seeds: Set<string> | null): void {
  for (const declaration of declarations(block)) {
    const match = CUSTOM_DECL.exec(declaration);
    if (match) {
      const name = match[1]!;
      const refs = defs.get(name) ?? new Set<string>();
      varRefs(declaration.slice(match[0].length), refs);
      defs.set(name, refs);
    } else if (seeds) varRefs(declaration, seeds);
  }
}

function blockOf(rule: CSSRule): string {
  const text = rule.cssText;
  const open = text.indexOf('{');
  return open < 0 ? '' : text.slice(open + 1, text.lastIndexOf('}'));
}

/** A nested rule's selector made absolute under its parent's: `&` stands for the parent, and a part without one is
 *  relative to it. */
function nestedSelector(selector: string, scope: string): string {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= selector.length; i++) {
    const c = selector[i];
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if ((c === ',' && depth === 0) || i === selector.length) {
      parts.push(selector.slice(start, i).trim());
      start = i + 1;
    }
  }
  const parent = `:is(${scope})`;
  return parts.map((part) => (part.includes('&') ? part.replaceAll('&', parent) : `${parent} ${part}`)).join(', ');
}

type GroupingRule = CSSRule & { cssRules?: CSSRuleList; style?: CSSStyleDeclaration; selectorText?: string };

/** `scope` is the selector a nested rule's is relative to, absent at a sheet's top level. */
function walk(rules: CSSRuleList, root: Element, defs: Map<string, Set<string>>, seeds: Set<string>, scope?: string): void {
  for (const rule of Array.from(rules) as GroupingRule[]) {
    const imported = (rule as CSSRule & { styleSheet?: CSSStyleSheet | null }).styleSheet;
    if (imported) {
      const inner = cssRulesOf(imported);
      if (inner) walk(inner, root, defs, seeds);
      continue;
    }
    const children = rule.cssRules;
    if (rule.type !== STYLE_RULE) {
      // Declarations after a nested rule apply to the rule holding them.
      if (scope !== undefined && rule.style && !children) readReached(rule.style.cssText, scope, root, defs, seeds);
      // @media, @supports, @layer and @container hold rules; a keyframe or a font face reaches no element.
      if (children) walk(children, root, defs, seeds, scope);
      continue;
    }
    const selector = scope === undefined ? rule.selectorText! : nestedSelector(rule.selectorText!, scope);
    // A rule holding nested ones serializes them in its text, so its own declarations are read from its style.
    const nests = children !== undefined && children.length > 0;
    readReached(nests ? rule.style!.cssText : blockOf(rule), selector, root, defs, seeds);
    if (nests) walk(children, root, defs, seeds, selector);
  }
}

function readReached(block: string, selector: string, root: Element, defs: Map<string, Set<string>>, seeds: Set<string>): void {
  const at = reach(selector, root);
  if (at.within || at.above) readBlock(block, defs, at.within ? seeds : null);
}

/** Every enabled sheet styling `doc`: its own, then its adopted ones, which come after them all and hold a theme's tokens. */
export function sheetsOf(doc: Document): CSSStyleSheet[] {
  return [...Array.from(doc.styleSheets), ...(doc.adoptedStyleSheets ?? [])].filter((sheet) => !sheet.disabled);
}

export function cssRulesOf(sheet: CSSStyleSheet): CSSRuleList | null {
  try {
    return sheet.cssRules;
  } catch {
    // A cross-origin sheet refuses to be read.
    return null;
  }
}

/**
 * The custom properties the story under `root` uses: those read by a declaration of a rule matching an element in
 * it, or by its inline styles, and every property one of those reads in turn through a definition that reaches it.
 * A definition on an ancestor reaches it by inheritance; an ancestor's other declarations do not count as use.
 */
export function usedCssVars(doc: Document, root: Element): Set<string> {
  const defs = new Map<string, Set<string>>();
  const seeds = new Set<string>();
  for (const sheet of sheetsOf(doc)) {
    const rules = cssRulesOf(sheet);
    if (rules) walk(rules, root, defs, seeds);
  }
  for (const el of Array.from(doc.querySelectorAll('[style]'))) {
    const within = root.contains(el);
    if (within || el.contains(root)) readBlock(el.getAttribute('style') ?? '', defs, within ? seeds : null);
  }

  const used = new Set<string>();
  const queue = [...seeds];
  while (queue.length > 0) {
    const name = queue.pop()!;
    if (used.has(name)) continue;
    used.add(name);
    for (const ref of defs.get(name) ?? []) queue.push(ref);
  }
  return used;
}
