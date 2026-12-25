const XML_SPACE = /^[ \t\n\r]$/;

/**
 * Throw, naming the character, when the SVG's text holds a code point `has` answers false for. A figure embeds only
 * the faces this page registers, so text past their coverage would export with glyphs the viewer's fonts must supply.
 * Only XML's own whitespace (space, tab, LF, CR) is exempt, as layout rather than a glyph: a typographic space such
 * as U+202F is drawn from the face like any other character.
 */
export function assertGlyphsCovered(svg: string, has: (codePoint: number) => boolean): void {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  for (const text of doc.querySelectorAll('text')) {
    const content = text.textContent ?? '';
    for (const ch of content) {
      const cp = ch.codePointAt(0)!;
      if (XML_SPACE.test(ch) || has(cp)) continue;
      const hex = cp.toString(16).toUpperCase().padStart(4, '0');
      throw new Error(`the figure's text "${content}" holds ${ch} (U+${hex}), which its embedded font has no glyph for`);
    }
  }
}
