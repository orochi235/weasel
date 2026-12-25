## Palette history can stop updating after an upgrade near the storage limit
- where: apps/theme-editor/src/presets.ts:145 (liveHistory.load)
- scenario: A returning user has a legacy palette undo history and enough free storage for a live slider edit but not a second copy of the history. Loading falls back to the legacy history, but the next history save still targets the new key and silently fails. Reloading can then lose the undo stack because the live slider value no longer matches any state in the old history. Keeping the writable legacy key as the save target until migration succeeds would let same-size replacements work.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: migration fallback applies only to reads
- confidence: sure

## An inherited pin branch is shown as a resettable local override
- where: apps/theme-editor/src/theme/entries.ts:39 (layerEntries)
- scenario: A parent pins a token in both dark and light, and its child pins that token only in dark. In light mode the chain fills the missing branch from the parent, but the Pins row still offers Reset because the child owns the pin name. Clicking it removes the child's dark pin through TokenLayer's missing-branch reset path. A light-mode row backed by an inherited branch should not offer to reset a dark-mode override.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/TokenLayer.tsx
- size: function
- cause: override detection checks the name instead of the selected branch
- confidence: sure

## Hue-gap diagnostics blame neutral pins that the generator excludes
- where: apps/theme-editor/src/palette/unmetGates.ts:49 (closestPins)
- scenario: In the palette lab, pin #333333 and #555555 with the default dark surface and positive hue floor. The dark gray fails the contrast gate. Both grays have the same incidental OKLab hue from rounding, so the explanation blames them for an impossible hue floor even though the generator and palette statistics exclude both as achromatic. The explanation should use the same hue eligibility rule.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pin diagnostics omit the achromatic filter
- confidence: likely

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

<!-- done: 3 findings, files read: 9 -->
