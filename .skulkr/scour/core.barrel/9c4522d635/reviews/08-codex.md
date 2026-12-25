## The font outline exports describe a size gate and browser requirement that do not apply to outline-only faces
- where: packages/core/src/barrel/renderer.ts:86 (registerFontOutlines and enableLocalFontOutlines)
- scenario: Register a web font from supplied bytes with registerFontOutlines, with no atlas or explicit canvas registration, and draw 8 px text without calling enableLocalFontOutlines. The barrel describes outlines as a large-text upgrade and promises SDF without local font access. The face-only layout test at packages/text/src/layout/layoutEntries.faceOnly.test.ts:108 exercises small text with no outline threshold or SDF face. resolveFontVariant returns the parsed outline face directly in this case. The documentation should distinguish obtaining installed font bytes from rendering an already registered face, and describe the threshold for faces that have an SDF tier.
- evidence: read
- severity: low
- size: line
- cause: outline promotion rules described as registration requirements
- confidence: sure

## The canvas font exports promise baked atlas precedence for variants that use canvas glyphs
- where: packages/core/src/barrel/renderer.ts:73 (registerCanvasFont)
- scenario: Register only the 700 italic atlas for Futura, register Futura as a canvas font, then draw 400 normal. The barrel says the baked atlas always wins, but the 400 normal request uses canvas glyphs. The matching case in packages/font/src/registerFont.test.ts exercises this fallthrough. The export documentation should describe precedence by requested variant, since a caller using a mixed registration cannot assume atlas metrics for the entire family.
- evidence: read
- severity: low
- size: line
- cause: family-wide precedence claim for variant-based resolution
- confidence: sure

## Files read

packages/core/src/barrel/canvas.ts
packages/core/src/barrel/chrome.ts
packages/core/src/barrel/editingSeams.ts
packages/core/src/barrel/icons.ts
packages/core/src/barrel/input.ts
packages/core/src/barrel/interactions.ts
packages/core/src/barrel/outlines.ts
packages/core/src/barrel/paint.ts
packages/core/src/barrel/paths.ts
packages/core/src/barrel/persistence.ts
packages/core/src/barrel/renderer.ts
packages/core/src/barrel/routing.ts
packages/core/src/barrel/scene.ts
packages/core/src/barrel/snap.ts
packages/core/src/barrel/viewport.ts

<!-- done: 2 findings, files read: 15 -->
