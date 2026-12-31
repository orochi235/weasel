import { closeOf, closerOf, cssTokens, isDelim, splitTopLevel } from '@weasel-js/svg';
import { varRefs } from '../frame/cssVarSyntax';
import { nestedSelector } from '../styles/nestedSelector';
import { cssRulesOf, sheetsOf } from '../styles/styleSheets';
import { loadable, replaceUrls } from './captureEmbed';
import { FLAT_PSEUDOS } from './captureFlat';

/** Pseudo-elements a rule is never kept for: restated already, or never shown in a still picture. */
const UNKEPT = new Set([
  ...FLAT_PSEUDOS.map(({ name }) => name.slice(2)),
  ...['backdrop', 'part', 'slotted', 'selection', 'highlight', 'target-text', 'search-text', 'spelling-error', 'grammar-error'],
]);

/** The rules that define what a computed value names: a font, a list's numbering, a palette. */
const NAMED = /^@(?:font-face|counter-style|font-feature-values|font-palette-values)\b/i;
const LAYER_ORDER = /^@layer\b[^{]*;?$/i;
const CONDITION = /^@(media|supports|layer|container|scope)\b[^{]*/i;

type Rule = CSSRule & { cssRules?: CSSRuleList; style?: CSSStyleDeclaration; selectorText?: string };

/** The document rules a picture still needs once every element in it has its computed style written on it. */
export interface KeptRules {
  css: string;
  /** Every custom property those rules read. */
  vars: ReadonlySet<string>;
}

interface Walk {
  doc: Document;
  shadow: boolean;
  /** What the URLs of the sheet being read are relative to. */
  base: string;
  /** Marks the copies of what `selector` matches live, and answers what selects them with its specificity; undefined for none. */
  select(selector: string): string | undefined;
  vars: Set<string>;
}

/** Whether `query` holds in the live window; whatever it has no way to ask holds. */
function mediaHolds(doc: Document, media: string | undefined): boolean {
  const query = (media ?? '').trim();
  if (!query || query === 'all' || typeof doc.defaultView?.matchMedia !== 'function') return true;
  return doc.defaultView.matchMedia(query).matches;
}

function supportsHolds(doc: Document, condition: string): boolean {
  const css = (doc.defaultView as (Window & typeof globalThis) | null)?.CSS;
  return typeof css?.supports !== 'function' || css.supports(condition);
}

/** `branch` of a selector cut before its first pseudo-element; undefined where it names none, or none a rule is kept for. */
function cutAtPart(branch: string): { subject: string; part: string } | undefined {
  const tokens = [...cssTokens(branch)];
  let inside = 0;
  for (const [i, token] of tokens.entries()) {
    if (token.start < inside) continue;
    if (closerOf(token)) inside = closeOf(branch, token.start) ?? branch.length;
    if (!isDelim(token, ':') || !tokens[i + 1] || !isDelim(tokens[i + 1], ':')) continue;
    const name = tokens[i + 2]?.value.replace(/\($/, '').toLowerCase() ?? '';
    if (UNKEPT.has(name) || name.startsWith('view-transition')) return undefined;
    return { subject: branch.slice(0, token.start), part: branch.slice(token.start) };
  }
  return undefined;
}

/** `body` on the parts `selector` names, of the elements it matches live. */
function partCss(selector: string, body: string, walk: Walk): string {
  if (!body) return '';
  const branches = splitTopLevel(selector, ',').flatMap((branch) => {
    const cut = cutAtPart(branch.trim());
    if (!cut) return [];
    const subject = /(?:^|[\s>+~])$/.test(cut.subject) ? `${cut.subject}*` : cut.subject;
    const selected = walk.select(subject);
    return selected === undefined ? [] : [selected + cut.part];
  });
  if (branches.length === 0) return '';
  varRefs(body, walk.vars);
  return `${branches.join(',')}{${inFull(body, walk)}}`;
}

const inFull = (css: string, { base }: Walk): string => replaceUrls(css, (url) => loadable(url, base));

/** Whether the page has loaded the font `rule` defines, or cannot say. One it has not is not in what the story shows. */
function isLoadedFace(rule: Rule, { doc }: Walk): boolean {
  const { fonts } = doc as Partial<Document>;
  const descriptor = (name: string, initial: string) => rule.style?.getPropertyValue(name).trim() || initial;
  const [family, weight, slant, range] = [descriptor('font-family', ''), descriptor('font-weight', 'normal'), descriptor('font-style', 'normal'), descriptor('unicode-range', 'U+0-10FFFF')];
  const unquoted = (name: string) => name.replace(/^["']|["']$/g, '');
  const faces = Array.from(fonts ?? []).filter(
    (face) => unquoted(face.family) === unquoted(family) && face.weight === weight && face.style === slant && face.unicodeRange.toLowerCase() === range.toLowerCase(),
  );
  return faces.length === 0 || faces.some((face) => face.status === 'loaded');
}

/** An `@import`'s rules where it stood, wrapped in its layer; nothing when its media or its `supports()` do not hold. */
function importedCss(rule: CSSImportRule, walk: Walk): string {
  // A cross-origin sheet refuses to be read, and is skipped.
  if (!rule.styleSheet || !mediaHolds(walk.doc, rule.media?.mediaText)) return '';
  const { supportsText, layerName } = rule as CSSImportRule & { supportsText?: string | null; layerName?: string | null };
  if (supportsText && !supportsHolds(walk.doc, supportsText) && !supportsHolds(walk.doc, `(${supportsText})`)) return '';
  const body = sheetCss(rule.styleSheet, walk);
  return layerName == null ? body : `@layer${layerName ? ` ${layerName}` : ''}{${body}}`;
}

/** The rules of a conditional or grouping rule. One asked of the window is answered here, since the picture has its own. */
function groupCss(rule: Rule, walk: Walk, scope: string | undefined): string {
  const [prelude, name] = CONDITION.exec(rule.cssText) ?? [];
  if (!rule.cssRules || !name) return '';
  const kind = name.toLowerCase();
  if (kind === 'media' && !mediaHolds(walk.doc, (rule as unknown as CSSMediaRule).media?.mediaText)) return '';
  if (kind === 'supports' && !supportsHolds(walk.doc, (rule as unknown as CSSSupportsRule).conditionText)) return '';
  // No element can be asked whether a selector matches within a scope, so the picture asks again.
  const within = kind === 'scope' && !walk.shadow ? { ...walk, select: (selector: string) => selector } : walk;
  const body = rulesCss(rule.cssRules, within, scope);
  if (kind === 'media' || kind === 'supports') return body;
  // An empty layer still takes its place in the order.
  return body || kind === 'layer' ? `${prelude!.trim()}{${body}}` : '';
}

/** `scope` is the selector a nested rule's is relative to. */
function ruleCss(rule: Rule, walk: Walk, scope: string | undefined): string {
  if ('styleSheet' in rule) return importedCss(rule as unknown as CSSImportRule, walk);
  if (rule.selectorText !== undefined && rule.style) {
    const selector = scope === undefined ? rule.selectorText : nestedSelector(rule.selectorText, `:is(${scope})`);
    return partCss(selector, rule.style.cssText, walk) + (rule.cssRules ? rulesCss(rule.cssRules, walk, selector) : '');
  }
  const text = rule.cssText;
  if (/^@font-face\b/i.test(text) && !isLoadedFace(rule, walk)) return '';
  if (NAMED.test(text) || LAYER_ORDER.test(text)) return inFull(text, walk);
  // Declarations after a nested rule apply to the rule holding them.
  if (scope !== undefined && rule.style && !rule.cssRules) return partCss(scope, rule.style.cssText, walk);
  return groupCss(rule, walk, scope);
}

const rulesCss = (rules: CSSRuleList, walk: Walk, scope?: string): string =>
  Array.from(rules, (rule) => ruleCss(rule as Rule, walk, scope)).filter(Boolean).join('\n');

/** `sheet`'s kept rules, its imports followed; none when it is disabled, its media do not hold, or it is of another origin. */
function sheetCss(sheet: CSSStyleSheet, walk: Walk): string {
  if (sheet.disabled || !mediaHolds(walk.doc, sheet.media?.mediaText)) return '';
  const rules = cssRulesOf(sheet);
  return rules ? rulesCss(rules, { ...walk, base: sheet.href ?? walk.base }) : '';
}

const PART = 'data-fg-part';

/**
 * What the rules of `host`'s document give the picture that no inline style can: the parts of controls and scrollbars,
 * which only a rule can style, and what computed values name (fonts, counter styles). Each rule is asked what it
 * matches live, and names its copies by mark, so nothing the picture lacks (an ancestor, a sibling, the root) or holds
 * differently (its size, a control's state) changes the answer.
 */
export function keptRules(host: HTMLElement, copies: ReadonlyMap<Element, Element>): KeptRules {
  const doc = host.ownerDocument;
  const roots = new Set<DocumentOrShadowRoot>([doc]);
  for (const el of copies.keys()) {
    const root = el.getRootNode();
    if (root instanceof ShadowRoot) roots.add(root);
    if (el.shadowRoot) roots.add(el.shadowRoot);
  }
  const vars = new Set<string>();
  let next = 0;
  const css: string[] = [];
  for (const root of [...roots].reverse()) {
    const marks = new Map<string, string | undefined>();
    const shadowSubjects = new Map<string, string>();
    const walk: Walk = {
      doc,
      shadow: root instanceof ShadowRoot,
      base: doc.baseURI,
      vars,
      select(selector) {
        if (!marks.has(selector)) {
          if (root instanceof ShadowRoot) {
            const id = String(next++);
            shadowSubjects.set(selector, id);
            marks.set(selector, markedSelector(selector, id));
          } else {
            marks.set(selector, markCopies(host, copies, selector, () => String(next++)));
          }
        }
        return marks.get(selector);
      },
    };
    const kept = sheetsOf(root).map((sheet) => sheetCss(sheet, walk)).filter(Boolean).join('\n');
    if (root instanceof ShadowRoot) markShadowCopies(root, copies, shadowSubjects);
    if (kept) css.push(walk.shadow ? `@layer{${kept}}` : kept);
  }
  return { css: css.join('\n'), vars };
}

function markCopy(out: Element, id: string): void {
  out.setAttribute(PART, `${out.getAttribute(PART) ?? ''} ${id}`.trim());
}

function markedSelector(selector: string, id: string): string {
  // The second branch contributes the original specificity without matching any element.
  return `:is(:where([${PART}~="${id}"]),${selector}:not(*))`;
}

let nextProbe = 0;

function markShadowCopies(root: ShadowRoot, copies: ReadonlyMap<Element, Element>, subjects: ReadonlyMap<string, string>): void {
  if (subjects.size === 0) return;
  const name = `--fg-capture-probe-${nextProbe++}-`;
  const reset = Array.from(subjects.values(), (id) => `${name}${id}:initial;`).join('');
  const selectors = Array.from(subjects, ([selector, id]) => `${selector}{${name}${id}:yes!important}`);
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`*, :host{${reset}}
${selectors.join('\n')}`);
  // The property is one live array: held uncopied, it would hold the probe too.
  const adopted = [...root.adoptedStyleSheets];
  root.adoptedStyleSheets = [...adopted, sheet];
  try {
    for (const [el, out] of copies) {
      if (el !== root.host && el.getRootNode() !== root) continue;
      const style = getComputedStyle(el);
      for (const id of subjects.values()) {
        if (style.getPropertyValue(name + id) === 'yes') markCopy(out, id);
      }
    }
  } finally {
    root.adoptedStyleSheets = adopted;
  }
}

function markCopies(
  host: HTMLElement,
  copies: ReadonlyMap<Element, Element>,
  selector: string,
  next: () => string,
): string | undefined {
  let matched: Element[];
  try {
    matched = [...(host.matches(selector) ? [host] : []), ...host.querySelectorAll(selector)];
  } catch {
    return undefined;
  }
  const outs = matched.flatMap((el) => copies.get(el) ?? []);
  if (outs.length === 0) return undefined;
  const id = next();
  for (const out of outs) markCopy(out, id);
  return markedSelector(selector, id);
}
