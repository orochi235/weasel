## Gate explanations can display the same value on both sides of a failure
- where: apps/theme-editor/src/palette/unmetGates.ts:25 (unmetGates)
- scenario: A realized hue gap of 29.995° against a 30° floor fails the exact check, but the explanation says “hue gap reaches 30° of the 30° asked for.” The failure message needs to preserve the visible shortfall. The contrast and distance messages can also round a miss into equality.
- evidence: read
- severity: low
- size: function
- cause: rounded values conceal an exact comparison
- confidence: sure

## The pinned-pair explanation measures colors before equalization
- where: apps/theme-editor/src/palette/unmetGates.ts:49 (closestPins)
- scenario: Pin two near-neutral colors and increase Equalize. The generator desaturates pins and converts them back to 8-bit hex, which can change their measured hue gap. The explanation can still blame the original pair for an impossible hue floor even when the displayed pins clear that floor and the palette misses a different gate. The diagnostic should use the same pin hues as the final gate check.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/PaletteLab.tsx, apps/theme-editor/src/layers/RampsLayer.tsx
- size: function
- cause: pin hues measured before final color conversion
- confidence: likely

## Gray pins are blamed for hue crowding even though the gate ignores them
- where: apps/theme-editor/src/palette/unmetGates.ts:49 (closestPins)
- scenario: In the Palette Lab, pin #ffffff and #808080 using the hex field and choose the light surface with the default gates. White misses the contrast requirement. The pins' nearly identical numerical hues also make the explanation claim the two pins prevent satisfying the hue floor. The generator excludes both colors from the hue gate because their chroma is below 0.01.
- evidence: read
- severity: medium
- size: function
- cause: missing chroma check for hue comparisons
- confidence: sure

## A failed palette-history migration leaves later saves targeting the key that could not fit
- where: apps/theme-editor/src/presets.ts:140 (liveHistory)
- scenario: Open a palette from an older build when local storage has room to replace its existing history but lacks room for a second copy. Migration fails and loads the legacy history. A subsequent edit with an equally sized history still saves only to the new key, so it cannot fit either. On reload the old stack is stale, and the hook drops it if it cannot reach the live state. A save should continue updating the legacy slot while the migration cannot complete.
- evidence: read
- severity: medium
- size: function
- cause: migration fallback applies only to reads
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
