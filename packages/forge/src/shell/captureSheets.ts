import { cssRulesOf } from '../frame/cssVarUse';
import { MIXED } from './captureLive';
import { MODAL, POPOVER } from './captureTopLayer';

/** The mark a copy carries for each state its markup cannot. */
const MARKS = new Map([
  [':indeterminate', MIXED],
  [':modal', MODAL],
  [':popover-open', POPOVER],
]);
const STATE_TOKEN = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]|:(?:indeterminate|modal|popover-open)(?![-\w\u0080-\uFFFF\\])/gi;

/** The live window's answers to the conditions a stylesheet's rules stand under. */
export interface LiveConditions {
  media(query: string): boolean;
  supports(condition: string): boolean;
}

/** `doc`'s window's answers; whatever it has no way to ask holds. */
export function liveConditions(doc: Document): LiveConditions {
  const view = doc.defaultView;
  return {
    media(list) {
      const query = list.trim();
      if (!query || query === 'all' || typeof view?.matchMedia !== 'function') return true;
      return view.matchMedia(query).matches;
    },
    supports: (condition) => typeof view?.CSS?.supports !== 'function' || view.CSS.supports(condition),
  };
}

/**
 * `sheet`'s rules as the live document applies them, for a copy in another document with another viewport: nothing
 * when it is disabled or its media do not hold, its imports followed, and every media condition answered already.
 */
export function liveSheetCss(sheet: CSSStyleSheet, live: LiveConditions): string {
  if (sheet.disabled || !live.media(sheet.media?.mediaText ?? '')) return '';
  const rules = cssRulesOf(sheet);
  return rules ? Array.from(rules, (rule) => liveCss(rule, live)).filter(Boolean).join('\n') : '';
}

/** An `@import`'s rules where it stood, wrapped in its layer; nothing when its media or its `supports()` do not hold. */
function importedCss(rule: CSSImportRule, live: LiveConditions): string {
  // A cross-origin sheet refuses to be read, and is skipped.
  if (!rule.styleSheet || !live.media(rule.media?.mediaText ?? '')) return '';
  const { supportsText } = rule as CSSImportRule & { supportsText?: string | null };
  if (supportsText && !live.supports(supportsText)) return '';
  const body = liveSheetCss(rule.styleSheet, live);
  const layer = (rule as CSSImportRule & { layerName?: string | null }).layerName;
  return layer == null ? body : `@layer${layer ? ` ${layer}` : ''}{${body}}`;
}

/**
 * `rule` as the copy of a story needs it. Only selectors can refer to a live state markup cannot hold, which is
 * rewritten to match its copy's mark too. A media condition is answered by `live`, since the copy is drawn in a document
 * whose viewport is the picture: a rule under one that holds stays, under `@media all`, and the rest go.
 */
function liveCss(rule: CSSRule, live: LiveConditions): string {
  if (typeof CSSImportRule !== 'undefined' && rule instanceof CSSImportRule) return importedCss(rule, live);
  if (typeof CSSMediaRule !== 'undefined' && rule instanceof CSSMediaRule) {
    if (!live.media(rule.media?.mediaText ?? '')) return '';
    return `@media all{${Array.from(rule.cssRules, (child) => liveCss(child, live)).join('\n')}}`;
  }
  const text = rule.cssText;
  const selector = rule instanceof CSSStyleRule ? rule.selectorText : '';
  const rewritten = selector.replace(STATE_TOKEN, (token) => {
    const mark = MARKS.get(token.toLowerCase());
    return mark ? `:is(${token}, [${mark}])` : token;
  });
  let end = selector.length;
  let result = rewritten;
  if ('cssRules' in rule) {
    for (const child of Array.from(rule.cssRules as CSSRuleList)) {
      const start = text.indexOf(child.cssText, end);
      if (start < 0) continue;
      result += text.slice(end, start) + liveCss(child, live);
      end = start + child.cssText.length;
    }
  }
  return result + text.slice(end);
}
