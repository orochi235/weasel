## The infeasibility message rounds a failed hue gap up to the requested gap
- where: apps/theme-editor/src/palette/unmetGates.ts:27 (unmetGates)
- scenario: At six colors and a 30° minimum, the existing unmetGates test supplies a measured hue gap of 29.995°. The exact gate fails, yet the explanation says the gap reaches 30° of the 30° requested. The pinned-pair explanation uses the same whole-degree rounding.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/palette/unmetGates.test.ts
- size: function
- cause: display precision hides a strict comparison
- confidence: sure

## Gray pins can be blamed for a hue gate they do not constrain
- where: apps/theme-editor/src/palette/unmetGates.ts:49 (closestPins)
- scenario: On the light surface, pin two different light grays using the custom hex field, leave a positive hue gap, and raise the minimum contrast. The gray pins can make the palette fail contrast. closestPins also compares their nearly identical numerical hue angles and claims the pins make the requested hue gap impossible. The generator excludes both colors from hue-gap comparisons because their chroma is below its hue threshold.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/palette/unmetGates.test.ts
- size: function
- cause: diagnostic omits the generator's chroma threshold
- confidence: sure

## An empty mode axis crashes the workbench before it can show the validation issue
- where: apps/theme-editor/src/theme/draft.ts:29 (deriveDraft)
- scenario: Open a theme definition with axes.mode set to { default: 'dark', values: {} }, as when its last mode is removed from the source file. This shape typechecks, and derive has a validation issue for an empty axis. deriveDraft instead returns an empty views array and an undefined primary. ThemeWorkbench reads primary.result outside its derivation error handler and throws during render.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/draft.test.ts
- size: function
- cause: empty mode list violates the primary view invariant
- confidence: sure

## An array in the live-state slot is overwritten without an unreadable backup
- where: apps/theme-editor/src/presets.ts:74 (liveOf)
- scenario: The live-state storage slot holds valid JSON of the wrong container type, such as [] from a storage mix-up. liveOf accepts the array as an object and returns defaults. PaletteLab persists those defaults on mount, so readStored never gets the rejection it needs to preserve the original value under an unreadable key.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/presets.test.ts
- size: line
- cause: object guard accepts arrays
- confidence: sure

## Files read

apps/theme-editor/src/palette/copicColors.ts
apps/theme-editor/src/palette/crayons.ts
apps/theme-editor/src/palette/legoColors.ts
apps/theme-editor/src/palette/unmetGates.ts
apps/theme-editor/src/presets.ts
apps/theme-editor/src/theme/api.ts
apps/theme-editor/src/theme/draft.ts
apps/theme-editor/src/theme/draftStorage.ts
apps/theme-editor/src/theme/entries.ts

<!-- done: 4 findings, files read: 9 -->
