/** Every enabled sheet styling `doc`: its own, then its adopted ones, which come after them all and hold a theme's tokens. */
export function sheetsOf(doc: DocumentOrShadowRoot): CSSStyleSheet[] {
  return [...Array.from(doc.styleSheets ?? []), ...(doc.adoptedStyleSheets ?? [])].filter((sheet) => !sheet.disabled);
}

export function cssRulesOf(sheet: CSSStyleSheet): CSSRuleList | null {
  try {
    return sheet.cssRules;
  } catch {
    // A cross-origin sheet refuses to be read.
    return null;
  }
}

