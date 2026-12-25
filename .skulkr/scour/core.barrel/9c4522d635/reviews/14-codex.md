## The root barrel imports font exports from an undeclared dependency
- where: packages/core/src/barrel/renderer.ts:69 (registerFont)
- scenario: An app installs only core under strict dependency isolation and imports registerFont from @weasel-js/core. The root barrel references @weasel-js/font directly, but core declares only the renderer, which owns its own font dependency. A flat install can mask the missing dependency. The published core entry needs a dependency it can resolve itself.
- evidence: read
- severity: medium
- fix: packages/core/package.json, package-lock.json
- size: line
- cause: direct font re-exports use a transitive dependency
- confidence: sure

## The canvas-font export documents the wrong precedence for a partially baked family
- where: packages/core/src/barrel/renderer.ts:73 (registerCanvasFont)
- scenario: Register only the 700 normal atlas for an installed family and explicitly enroll it with registerCanvasFont. Request 400 normal. The barrel says the baked atlas always wins, but resolveFontVariantInternal passes the 700 atlas as a distant match to missResolveResult, which uses the explicitly enrolled 400 canvas face first. The guidance should distinguish exact or near atlas matches from distant ones.
- evidence: read
- severity: low
- fix: packages/core/src/barrel/renderer.ts
- size: line
- cause: documentation omits the distant-atlas branch
- confidence: sure

## The outline-font export describes a rendering fallback without the registration rejection
- where: packages/core/src/barrel/renderer.ts:92 (enableLocalFontOutlines)
- scenario: An app follows the barrel guidance and awaits enableLocalFontOutlines when its font-settings button is clicked on a browser without queryLocalFonts. The barrel describes degradation to SDF, but the awaited call rejects immediately, so any setup after it is skipped unless the app handles the rejection. The guidance should distinguish renderer fallback from the registration promise and also cover permission denial.
- evidence: read
- severity: low
- fix: packages/core/src/barrel/renderer.ts
- size: line
- cause: renderer fallback conflated with registration behavior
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

<!-- done: 3 findings, files read: 15 -->
