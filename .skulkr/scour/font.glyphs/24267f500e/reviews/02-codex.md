## Keycaps without the optional variation selector miss emoji presentation

- where: packages/font/src/emojiCluster.ts:1 (hasEmojiPresentation)
- scenario: Paste a keycap such as `1\u20E3` into text. The classifier returns false because it requires FE0F before the enclosing keycap, although this sequence also has emoji presentation and should be eligible for the color glyph path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keycap detection requires FE0F
- confidence: sure

## Zooming out can discard a ready sharp emoji bake while its replacement is pending

- where: packages/font/src/dynamic/sharpColor.ts:106 (sharperColorGlyph)
- scenario: Render an emoji at 8× until level 3 is baked, then zoom out to 3× with the bake budget exhausted for the frame. Level 2 is queued, and the lookup ignores the ready level 3 and returns null. The emoji falls back to its much softer base bitmap even though the existing level 3 can cover the requested scale until level 2 lands.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback search excludes higher ready levels
- confidence: sure

## Disabling machine outlines during a permission request leaves outlines enabled

- where: packages/font/src/machineFonts.ts:138 (enableMachineFontOutlines)
- scenario: Start enabling machine outlines, call disableMachineFontOutlines while the query is pending, then grant permission. Disable drains only the holds already recorded. The pending enable subsequently registers and retains faces, so the canvas still switches to outlines after disable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disable does not invalidate pending enable calls
- confidence: sure

## Installed-font probing can enroll a nonexistent family when its name contains a double quote

- where: packages/font/src/machineFonts.ts:70 (isInstalled)
- scenario: Pass a custom candidate whose literal family name contains a double quote, such as `Studio "Display"`. The CSS font assignment is invalid, so Canvas retains the last baseline font (sans-serif). On the first comparison against monospace the stale width differs, marking the nonexistent family installed. Both probe strings need to serialize the literal name as a CSS string.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unescaped CSS string interpolation
- confidence: sure

## Failed first atlas registrations leave empty URL maps behind

- where: packages/font/src/heldFontUrls.ts:72 (releaseFontUrls)
- scenario: An app loads external font assets under per-asset family names and encounters missing metrics files. Each failed first registration deletes the variant but leaves a family key and an empty map in held for the rest of the process. The last failed variant should release the family map too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty parent map retained after deletion
- confidence: sure

## Warning deduplication retains every distinct missing family or glyph indefinitely

- where: packages/font/src/fallback.ts:61 (claimFallbackWarning)
- scenario: A long-lived editor opens successive imported documents with unavailable family names. The cross-family warnings and missing-glyph warnings accumulate keys for those documents in one process-wide Set and closing a document never releases its keys. Deduplication needs bounded retention.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded process-wide warning set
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
