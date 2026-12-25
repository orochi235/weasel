## Zooming out can discard an available sharper emoji bake
- where: packages/font/src/dynamic/sharpColor.ts:106 (sharperColorGlyph)
- scenario: Draw an emoji first at 5 device pixels per base texel so level 3 lands, then zoom out to 3. While level 2 is queued or starved, the lookup ignores the ready level 3 and drops to the base bake or a lower level. The existing level 3 could keep the emoji sharp while the preferred bake is unavailable.
- evidence: read
- severity: medium
- size: function
- cause: fallback search starts at the requested level and only goes down
- confidence: sure

## Disabling machine-font outlines during permission leaves them enabled afterward
- where: packages/font/src/machineFonts.ts:138 (enableMachineFontOutlines)
- scenario: Start enabling outlines with an explicit machine font registered, disable while the browser prompt or font-file read is pending, then let that request succeed. Disable drains the current release list, and the earlier enable subsequently adds a new hold. The completed request should honor the intervening disable.
- evidence: read
- severity: medium
- size: function
- cause: a pending enable can publish a hold after disable
- confidence: sure

## Font probing misidentifies family names containing double quotes
- where: packages/font/src/machineFonts.ts:71 (isInstalled), packages/font/src/machineFonts.ts:80 (shapeOf)
- scenario: Pass an installed family with a double quote in its name through the public custom candidate API. The generated canvas font string is invalid, so the browser retains the previous font and the probe compares or hashes the wrong face. The supplied family should be escaped as a CSS string.
- evidence: read
- severity: low
- size: line
- cause: direct interpolation into a CSS quoted string
- confidence: sure

## A valid SVG outline using horizontal and vertical commands can bake as blank
- where: packages/font/src/dynamic/glyphRasterizer.ts:81 (pathBounds)
- scenario: Supply a custom shaped outline such as `M0 0H1V-1H0Z` through the documented em-space SVG path interface. Path2D can fill the square, but the bounds pass groups the single operands into coordinate pairs and drops the final operand. Here it derives zero height, so rasterizePath returns a blank glyph.
- evidence: read
- severity: medium
- size: function
- cause: bounds calculation assumes every path operand is in an absolute coordinate pair
- confidence: sure

## Browser-loaded web fonts are reported as installed machine fonts
- where: packages/font/src/machineFonts.ts:68 (isInstalled)
- scenario: Load a web font named Georgia on a machine without Georgia before calling registerAvailableFonts. The canvas uses the loaded face and the widths differ from the generic baselines, so Georgia is offered as an installed machine font even though local outline access cannot find it.
- evidence: read
- severity: medium
- size: design
- cause: canvas probe conflates document fonts and installed fonts
- confidence: sure

## Keycap sequences without a variation selector miss whole-cluster rendering
- where: packages/font/src/emojiCluster.ts:1 (hasEmojiPresentation)
- scenario: Paste an unqualified keycap such as `1\u20E3` into text. Even on a platform that draws this sequence as a single color keycap, resolveColorCluster skips the color rasterizer and falls back to code-point layout. It should let the canvas determine whether it draws the keycap in color.
- evidence: read
- severity: low
- size: line
- cause: keycap pattern requires the optional emoji variation selector
- confidence: sure

## A failed first atlas load leaves an empty URL map for the family
- where: packages/font/src/heldFontUrls.ts:72 (releaseFontUrls)
- scenario: Register user-supplied font families whose atlas URLs fail, for example when opening documents referencing missing fonts. The last failed variant is deleted, but its family and empty map stay in held for the lifetime of the module. The map should disappear once no variant holds URLs.
- evidence: read
- severity: low
- size: line
- cause: deleting the last variant leaves its parent map behind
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

<!-- done: 7 findings, files read: 17 -->
