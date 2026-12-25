## Hue gap diagnostics can show the same gap as both achieved and impossible
- where: apps/theme-editor/src/palette/unmetGates.ts:27 (unmetGates)
- scenario: A 30° floor and a measured gap of 29.995° produce “hue gap reaches 30° of the 30° asked for” under the infeasibility banner. The diagnostic should show the shortfall. The pinned-pair explanation has the same problem when a pinned pair falls just below the floor.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/palette/unmetGates.test.ts
- size: function
- cause: whole-degree formatting of a strict comparison
- confidence: sure

## Neutral pins can be blamed for a hue gate they cannot violate
- where: apps/theme-editor/src/palette/unmetGates.ts:49 (closestPins)
- scenario: Pin pure black and pure white via the hex picker and leave the contrast and hue gates enabled on the dark surface. Black fails contrast, but the explanation also says that black and white sit 0° apart and make the hue floor impossible. The generator excludes achromatic pairs from its hue gate, so these pins should only be blamed for gates they actually violate.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/palette/unmetGates.test.ts
- size: function
- cause: diagnostic omits the generator's chroma filter
- confidence: sure

## A failed history migration leaves new undo steps writing to the full destination
- where: apps/theme-editor/src/presets.ts:139 (liveHistory)
- scenario: Reopen a palette with a legacy undo history in an origin where quota permits updating that existing entry but cannot fit a second full copy. Migration falls back to loading the old key, but subsequent history saves still target the new key alongside the old copy. A same-size updated history can keep failing until storage is freed, so after reload recent undo steps are missing even though the old slot could hold them.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/presets.test.ts
- size: function
- cause: migration fallback switches reads only
- confidence: sure

## An empty mode axis makes the workbench crash before showing its validation issue
- where: apps/theme-editor/src/theme/draft.ts:29 (deriveDraft)
- scenario: Open a dev-server theme with `axes: { mode: { default: 'dark', values: {} } }` and no parent defining mode. The empty values record typechecks and the engine has a validation issue for it. The draft builds no views and returns an undefined primary, so ThemeWorkbench throws on primary.result outside its derivation error handler. The editor should surface the invalid axis.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeWorkbench.test.tsx
- size: function
- cause: primary view assumes a nonempty mode axis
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
