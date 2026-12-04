# Findings: ui.components.BandEditor

## A one-shot key edit made during a pointer drag is silently overwritten by the drag's commit
- where: packages/ui/src/components/BandEditor/useBandDraft.ts:89 (seamCommit); packages/ui/src/components/BandEditor/bandCommands.ts:107 (onRootKeyDown)
- scenario: press a band body or seam and start dragging (a seam draft exists, `draft.from` = the N bands at press), then, still holding the pointer, press `x` (or `s`, or `l`) with a band selected. `onRootKeyDown` is not refused mid-drag, so `mergeBand` commits N−1 bands through `onChange`. On release the Slider commits its drag buffer (N−1 seams from the thumbs it held at press), and `seamCommit` applies them to `draftRef.current.from`, the stale N-band snapshot, and calls `onChange` with N bands: the merge is undone and the merged band comes back. A split (`s`) mid-drag is dropped the same way; a lock (`l`) is reverted, since `from` carries the old `locked` flags. With no draft yet (drag below threshold), `from` falls back to the new `committed`, whose length no longer matches the seam list, so `withSeams` shifts every seam after the edit by one band. The same holds for an edge drag: `rangeCommit` sends `latest`, built from the press-time `committed`, overwriting a key edit made during it. Expected: key edits are refused while a drag holds the editor (or the drag is canceled), so one edit cannot erase another.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx, packages/ui/src/components/BandEditor/bandCommands.ts
- size: function
- cause: key commands not gated on an active drag; commit reads a press-time snapshot
- confidence: likely

## A seam dragged onto its neighbor collapses a band to zero width, leaving it unclickable and a thumb ungrabbable
- where: packages/ui/src/components/BandEditor/BandStrip.tsx:56 (neighbors)
- scenario: four bands; drag seam 2 left until it clamps at seam 1. `neighbors` bounds a thumb inclusively at its neighbor's value (`[thumbs[index-1].value, thumbs[index+1].value]`), so seam 2 lands exactly on seam 1 and band 1 has zero width. Its button is 0px wide, so it can no longer be clicked, selected or body-dragged by pointer, and its payload is invisible though still in `value`. The two thumbs now coincide; the later one in the DOM (seam 2) is on top and can only move right, so seam 1 beneath it cannot be pressed to move left until seam 2 is dragged away first. The component's own doc promises "Seams clamp at their neighbors rather than crossing, so a drag can never destroy a band", but a zero-width band is destroyed for every pointer purpose; `splitBands` and the ruler cannot split it either (`at > from && at < to` never holds). Expected: a seam stops a minimum span (a pixel, or a key step) short of its neighbor and of `lo` / `hi`, as the range edges already stop one `KEY_STEP` short.
- evidence: read
- severity: medium
- size: line
- cause: inclusive neighbor bounds with no minimum band span
- confidence: likely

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

<!-- done: 2 findings, files read: 16 -->
