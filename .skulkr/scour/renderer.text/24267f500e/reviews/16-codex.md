## Texture owner lookups skip the touch callback for owner-served entries
- where: packages/renderer/src/textures/registerTexture.ts:98 (getTexture)
- scenario: An owner supplies a bitmap from its own cache through entry and uses touched to replace it or mark it recently used. The lookup returns the bitmap immediately. The owner contract says a successful lookup calls touched and then reads the entry, so a draw can instead use the superseded bitmap or allow a bitmap it just drew to be evicted.
- evidence: read
- severity: low
- fix: packages/renderer/src/textures/registerTexture.ts
- size: function
- cause: owner entry bypasses the successful-lookup path
- confidence: sure

## A text command built before a custom paint kind loads keeps unresolved paint coordinates
- where: packages/renderer/src/textPaints.ts:52 (rememberTextPaints)
- scenario: Build standalone text at x=100 with a bounds-relative custom paint while its registered lazy loader is pending. The first resolution leaves the paint in bounds units because its converter is unavailable. After the loader lands, drawing the same command uses the newly registered painter with the original coordinates. A freshly built command runs the converter and passes coordinates relative to the text box. For a fixed-size command the originals are discarded, and for a measured command a paint registration alone does not change outlineGeneration.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textPaints.ts, packages/renderer/src/textCommand.ts
- size: design
- cause: paint resolution ignores paint-kind registration changes
- confidence: sure

## Refreshing a same-URL image can leave the previous pixels in a registered texture
- where: packages/renderer/src/textures/imageLoadCount.ts:5 (imageLoadCount)
- scenario: A registered image reloads a stable URL and receives different pixels at the same natural dimensions. An ancestor's capture-phase load handler stops propagation, for example to keep widget-local image events inside the widget. The image still decodes, but the target listener never counts the load. Even an explicit render keeps the previous texture because the URL, dimensions and load count still match.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLTextureCache.ts, packages/renderer/src/retain/RetainedSources.ts, packages/renderer/src/textures/imageLoadCount.ts
- size: design
- cause: same-URL image revisions depend on delivery to the target listener
- confidence: sure

## Texture registration can expose a half-refilled text command to a render callback
- where: packages/renderer/src/textCommand.ts:101 (textCommandFromRunsInto)
- scenario: Refill text already used by a retained group and give it a hatch paint whose tile has never been rasterized. A textureRegistry subscriber renders the group synchronously when the tile registers. The refill counter has advanced and the runs already contain the new text, but the hatch is still the authored paint because commandFill has yet to return. The callback can bake the group without the hatch and file it under the new refill and texture versions. Completing the refill changes the paint to a texture handle without changing either version again.
- evidence: read
- severity: low
- fix: packages/renderer/src/textCommand.ts, packages/renderer/src/textPaints.ts
- size: design
- cause: the refill is published before paint conversion finishes
- confidence: sure

## Files read

packages/renderer/src/spriteSheet.ts
packages/renderer/src/state/GroupState.ts
packages/renderer/src/state/colorMatrix.ts
packages/renderer/src/state/identityColorMatrix.ts
packages/renderer/src/strokeLengths.ts
packages/renderer/src/targetRect.ts
packages/renderer/src/test-seams.ts
packages/renderer/src/textBounds.ts
packages/renderer/src/textCommand.ts
packages/renderer/src/textLayout.ts
packages/renderer/src/textPaints.ts
packages/renderer/src/textRuns.ts
packages/renderer/src/textures/imageLoadCount.ts
packages/renderer/src/textures/registerTexture.ts
packages/renderer/src/warmPrograms.ts
packages/renderer/src/warnOnce.ts

<!-- done: 4 findings, files read: 16 -->
