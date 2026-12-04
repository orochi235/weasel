# Findings: ui.components.BandEditor

## A ruler split moves the selection one band right but leaves focus on the index-keyed button, so focus and selection land on different bands
- where: packages/ui/src/components/BandEditor/bandCommands.ts:50 (createBandCommands, splitAt)
- scenario: bands A B C. Click C: Chrome and Firefox focus the button and select index 2. Click the ruler inside A: `onTrackPointerDown` calls `preventDefault`, so focus stays on C's button. `splitAt` splits A and moves the selection to 3 so it stays on C. The Slider keys its regions by index (`region-${i}` in Slider/SliderRegion.tsx:46), so the focused DOM button is still region 2, which now draws B. Focus is on B and the selection is on C. `onBandFocus` doesn't fire again, so nothing reconciles them. Space or Enter on the focused button then selects B. Expected: when the focused band is the selected band, focus follows it to its new index, as `mergeSelected` already does for a merge.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: function
- cause: selection index shifted, focus left on an index-keyed element
- confidence: likely

## A touch long-press on a band toggles its lock, even in the middle of a drag
- where: packages/ui/src/components/BandEditor/bandCommands.ts:87 (onBandContextMenu)
- scenario: the editor has `onRangeChange`, so `canLock` is true, on Android Chrome. The user presses an interior band and holds it briefly before dragging (an ordinary touch drag). Chrome fires `contextmenu` on the long-press. `onBandContextMenu` calls `preventDefault` and `lockAt`, so the band toggles its lock and `onChange` is sent while a region drag may be running. The drag's later commit (`seamCommit`, built from `draft.from`, the bands before the toggle) then sends bands with the old lock state. The lock flips, then flips back or not depending on order. Expected: only a mouse or pen secondary click locks; `contextmenu` from a touch long-press should be ignored.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/bandCommands.ts, packages/ui/src/components/BandEditor/BandStrip.tsx
- size: function
- cause: contextmenu not filtered by pointer type
- confidence: likely

## With an empty `value`, the min edge handle reports aria-valuemin and aria-valuemax both equal to `max`, while aria-valuenow is `min`
- where: packages/ui/src/components/BandEditor/scale.ts:13 (unitEdges); packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx:57,112
- scenario: `value=[]`, which unruled.md treats as a list not yet loaded, with `onRangeChange`. `unitEdges([])` returns `[1]` instead of `[0, 1]` (its doc promises "from 0 to 1"). `edgeReach` then sees zero bands, treats them all as locked, and returns `[1, 1]` for the min edge. The handle announces a valuemin/valuemax of `max` with a valuenow of `min`, which is outside its own range. Home and End jump to `max` and do nothing. Expected: edges `[0, 1]` for an empty list, so the min end reports a reach that contains where it stands.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/scale.ts
- size: line
- cause: empty band list yields a single edge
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
