# Findings: ui.components.BandEditor

## A ruler split left of the focused, selected band moves the selection but leaves focus on a different band
- where: packages/ui/src/components/BandEditor/bandCommands.ts:52 (createBandCommands, splitAt / onTrackPointerDown)
- scenario: FOUR bands, Tab to band 3 (focusing a band selects it, so band 3 is focused and selected). Click the ruler inside band 1. `onTrackPointerDown` calls `preventDefault`, so focus stays on the band button at DOM index 3, and `splitAt` moves the selection to 4 to follow the old band 3. Slider keys its regions by index (`region-${i}` in Slider/SliderRegion.tsx), so the focused button now draws `next[3]`, the old band 2. The focus ring sits on one band and the selection highlight on the one to its right; pressing x merges the highlighted band, not the focused one. `mergeSelected` goes out of its way to move focus and selection together (focusing the absorbing band), so the two edits answer "does focus follow the selected band" differently. The same split happens on a merge when focus sits on a band right of the selected one.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: function
- cause: selection index shifted without moving focus with it
- confidence: likely

## `splitBand`'s default shares the payload object instead of duplicating it, as its doc says
- where: packages/ui/src/components/BandEditor/BandEditor.tsx:73 (keepData), doc at :66
- scenario: the prop doc says "Default duplicates `from`", but `keepData` returns the same `data` reference, so after a split two bands hold one payload object. A consumer that edits a band's payload in place, or keys anything by payload identity (a `WeakMap`, a React key from `data`, `indexOf(data)`), changes or finds both bands when it meant one. Either the default should copy the payload, or the doc should say the two bands share one payload.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx
- size: line
- cause: doc/behavior mismatch on payload identity
- confidence: sure

## `bands.ts` is an empty file left behind when the band model moved to quantity
- where: packages/ui/src/components/BandEditor/bands.ts:1
- scenario: commit 6c931432ae ("move the band-list model into quantity") emptied the file but didn't delete it. Nothing imports it. Under `isolatedModules`, a source file with no import or export reads as a global script, and the tree now holds a module that names a model it no longer contains.
- evidence: read (git log)
- severity: low
- fix: delete packages/ui/src/components/BandEditor/bands.ts
- size: line
- cause: incomplete move
- confidence: sure

## Files read
packages/ui/src/components/BandEditor/BandEditor.module.css
packages/ui/src/components/BandEditor/BandEditor.stories.tsx
packages/ui/src/components/BandEditor/BandEditor.tsx
packages/ui/src/components/BandEditor/BandRuler.tsx
packages/ui/src/components/BandEditor/BandStrip.tsx
packages/ui/src/components/BandEditor/DraftGhost.tsx
packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx
packages/ui/src/components/BandEditor/bandCommands.ts
packages/ui/src/components/BandEditor/bands.ts
packages/ui/src/components/BandEditor/index.ts
packages/ui/src/components/BandEditor/retag.ts
packages/ui/src/components/BandEditor/scale.ts
packages/ui/src/components/BandEditor/seamGhost.ts
packages/ui/src/components/BandEditor/track.ts
packages/ui/src/components/BandEditor/useBandDraft.ts
packages/ui/src/components/BandEditor/useTrackPointer.ts

<!-- done: 3 findings, files read: 16 -->
