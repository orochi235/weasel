import { cssRulesOf, sheetsOf } from '../styles/styleSheets';

type MediaRule = CSSRule & { media?: MediaList; cssRules?: CSSRuleList; styleSheet?: CSSStyleSheet | null };

function collectRules(rules: CSSRuleList, conditions: Set<string>): void {
  for (const rule of Array.from(rules) as MediaRule[]) {
    if (rule.media?.mediaText) conditions.add(rule.media.mediaText);
    if (rule.styleSheet) collectSheet(rule.styleSheet, conditions);
    if (rule.cssRules) collectRules(rule.cssRules, conditions);
  }
}

function collectSheet(sheet: CSSStyleSheet, conditions: Set<string>): void {
  if (sheet.media?.mediaText) conditions.add(sheet.media.mediaText);
  const rules = cssRulesOf(sheet);
  if (rules) collectRules(rules, conditions);
}

export function watchCssMedia(doc: Document, change: () => void) {
  const listened = new Map<string, MediaQueryList>();
  const sync = (shadows: readonly ShadowRoot[]) => {
    const view = doc.defaultView;
    if (!view?.matchMedia) return;
    const conditions = new Set<string>();
    for (const tree of [doc, ...shadows]) {
      for (const sheet of sheetsOf(tree)) collectSheet(sheet, conditions);
    }
    for (const [condition, query] of listened) {
      if (conditions.has(condition)) continue;
      query.removeEventListener('change', change);
      listened.delete(condition);
    }
    for (const condition of conditions) {
      if (listened.has(condition)) continue;
      const query = view.matchMedia(condition);
      query.addEventListener('change', change);
      listened.set(condition, query);
    }
  };
  return {
    sync,
    dispose() {
      for (const query of listened.values()) query.removeEventListener('change', change);
      listened.clear();
    },
  };
}
