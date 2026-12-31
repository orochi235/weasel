## A loaded font with a literal comma in its family name can leave stale canvas glyphs
- where: packages/font/src/dynamic/fontLoads.ts:22 (loadedFamilyKeys)
- scenario: Register the CSS family string `"Design, Display"` and draw before its web font loads. If the FontFaceSet reports the decoded family name `Design, Display`, both parsers split it into two names and the load event never emits the registered key `DESIGN, DISPLAY`. The fallback glyphs and metrics remain cached after the intended font loads.
- evidence: read
- severity: low
- size: line
- cause: loaded descriptor treated exclusively as a CSS list when its decoded name contains a comma
- confidence: likely

## Machine-font discovery misses fonts whose coverage excludes the Latin probe
- where: packages/font/src/machineFonts.ts:71 (isInstalled)
- scenario: Ask `installedFamiliesIn` to discover a locally installed Arabic-only or CJK-only font with no glyphs for the ASCII probe. Each candidate measurement uses the same fallback glyphs as the corresponding bare generic, so the family is missing from the returned list even though it can render text in its supported script.
- evidence: read
- severity: medium
- size: function
- cause: installed-font detection uses only ASCII coverage
- confidence: sure

## Machine-font discovery can enroll a generic keyword as a named installed family
- where: packages/font/src/machineFonts.ts:123 (installedFamiliesIn)
- scenario: Pass `['monospace']` from a font menu that allows CSS family strings. The candidate measurement sets `72px monospace, serif` in one comparison, which differs from `72px serif` on ordinary systems. The returned list therefore claims that the machine has a named family called monospace, and `registerAvailableFonts` enrolls it as a discovered machine font.
- evidence: read
- severity: low
- size: line
- cause: generic CSS keywords participate in named-font detection
- confidence: sure

## An enable canceled by disable reports outlines it already released
- where: packages/font/src/machineFonts.ts:160 (enableMachineFontOutlines)
- scenario: Enable machine outlines for Georgia, disable them while the permission prompt is open, and then grant permission. With no other holder, the stale enable releases Georgia and still resolves to `['Georgia']`, even though its promise is documented to report the families that gained outlines. A menu awaiting that promise can show Georgia upgraded when it is back on the canvas tier.
- evidence: read
- severity: medium
- size: line
- cause: canceled completion returns the successful registration list
- confidence: sure

## The white probe fill hides all-white color glyphs
- where: packages/font/src/dynamic/glyphRasterizer.ts:92 (premultipliedColor)
- scenario: Load a custom color emoji font that supplies a fixed-white heart for U+2764 U+FE0F and render that cluster over a dark background. Canvas draws the fixed white layers, but every nontransparent pixel matches the probe fill. The rasterizer returns null and layout falls back to separate code points, losing the color glyph and its fixed white paint.
- evidence: read
- severity: low
- size: function
- cause: single probe fill is indistinguishable from a glyph that uses the same fixed color
- confidence: sure

## Distinct missing-glyph warnings can suppress each other when family names contain a pipe
- where: packages/font/src/glyphWarnings.ts:16 (warnMissingGlyph)
- scenario: Miss the same code point first when family `A|B` substitutes to `C` and then when family `B` substitutes to `C|A`. Both warnings claim `missing-glyph|C|A|B|` followed by the code point, so the second is silently suppressed even though it concerns different fonts. The atlas registry explicitly supports pipes in family names.
- evidence: read
- severity: low
- size: line
- cause: an unescaped delimiter joins two family names into one key
- confidence: sure

## Files read

packages/font/src/dynamic/fontLoads.ts
packages/font/src/dynamic/glyphRasterizer.ts
packages/font/src/dynamic/sharpColor.ts
packages/font/src/dynamic/shelfPack.ts
packages/font/src/emojiCluster.ts
packages/font/src/faceMetrics.ts
packages/font/src/fallback.ts
packages/font/src/familyFace.ts
packages/font/src/fetchAtlasFace.ts
packages/font/src/fontCatalog.ts
packages/font/src/fontStyle.ts
packages/font/src/glyphMetrics.ts
packages/font/src/glyphReady.ts
packages/font/src/glyphWarnings.ts
packages/font/src/heldFontUrls.ts
packages/font/src/index.ts
packages/font/src/machineFonts.ts

<!-- done: 6 findings, files read: 17 -->
