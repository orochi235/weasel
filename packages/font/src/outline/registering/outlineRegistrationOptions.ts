import type { Font } from 'opentype.js';
import type { OutlineParser } from '../parsing/OutlineFace';
import { createOpenTypeParser, openTypeParser } from '../parsing/opentypeParser';

/** Options for registering an outline font, with either a parser or an already parsed font. */
export type RegisterFontOutlinesOptions = {
  /**
   * The `@font-face` `src` that gives DOM text this face — what the text edit
   * overlay sets its glyphs in, so they match the canvas's. Defaults to
   * `url(…)` of a URL source and to the bytes themselves otherwise; a face
   * whose bytes the browser cannot load directly, such as one member of a
   * `.ttc`, names it here instead (`local("Helvetica-Bold")`).
   */
  cssSrc?: string;
} & ({
  /** Override the default opentype.js parser. Mostly a test seam; also the
   *  hook for a consumer who already has a font parser in their bundle. */
  parser?: OutlineParser;
  parsed?: undefined;
} | {
  /**
   * The font opentype.js already parsed from this registration's bytes, which then are not parsed again: the face,
   * GPOS kerning included, is the one the default parser would build from them. The source must be that one font,
   * not the collection holding it. Not with `parser`.
   */
  parsed?: Font;
  parser?: undefined;
});

/** Selects the source parser and validates options supplied by JavaScript callers. */
export function parserFor({ parser, parsed }: {
  parser?: OutlineParser;
  parsed?: Font;
}): OutlineParser {
  if (parser && parsed) throw new Error('registerFontOutlines takes a parser or a parsed font, not both');
  return parser ?? (parsed ? createOpenTypeParser(undefined, parsed) : openTypeParser);
}
