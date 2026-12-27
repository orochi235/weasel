## Baked cursors shift hotspots that round to the far edge
- where: packages/cursor/src/bake.ts:160 (bakeFrame)
- scenario: Bake a custom 24-unit glyph at 24 px with its hotspot at [23.75, 12] and its paint entirely inside the box. The frame adds no padding since 23.75 is below 24. The hotspot rounds to 24, then the final clamp changes it to 23. The image needs a pixel of padding on each side so it can keep the rounded aim at 24 relative to the glyph's box.
- evidence: read
- severity: low
- fix:
- size: line
- cause: padding checks the unrounded coordinate against the image extent
- confidence: sure

## A malformed URL with repeated CSS escapes can stall fallback validation
- where: packages/cursor/src/cssTokens.ts:22 (scan)
- scenario: A cursor editor validates an unquoted URL pasted from generated CSS with a filename containing repeated escaped spaces, followed by a stray quote before the closing parenthesis. For example, repeat the CSS sequence `a\20` 30 times inside `url(...".png), pointer`. Each escape can match either both hex digits or fewer digits followed by ordinary URL characters. The quote forces the URL regex to try the combinations of those equivalent tokenizations before it can reject the input. Malformed quoted strings have the same problem in the string pattern.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: overlapping escape and ordinary-character matches under backtracking
- confidence: sure

## A style observer can keep the cursor sink from finishing its first probe
- where: packages/cursor/src/cursorSink.ts:185 (elementWriter.takes)
- scenario: A custom element observes its style and calls `sink.setBase({ kind: 'css', css: 'crosshair' })` whenever the inline cursor becomes empty, to supply its default cursor. Start with `help` inline, then ask the sink for the uncached `crosshair` base. The probe clears the inline cursor and triggers the observer. The nested write restores `help` and repeats the uncached probe, which clears it again and reenters the observer. The same request recurses without establishing a verdict or showing `crosshair`.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: equivalent nested writes restart an unfinished live-element probe
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cssMath.ts
packages/cursor/src/cssTokens.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/fit.ts

<!-- done: 3 findings, files read: 7 -->
