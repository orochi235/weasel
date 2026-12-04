# Findings: ui.components.BandEditor

## A seam drag that outlives an edge drag commits its press-time seams over the rescale
- where: packages/ui/src/components/BandEditor/useBandDraft.ts:85 (seamInput / seamCommit)
- scenario: Touch, two fingers. Finger 1 presses a seam (Slider's `beginThumbDrag` copies every thumb into its buffer at press). Finger 2 drags the `max` edge inward and lifts; `onRangeChange` commits a new range with every seam rescaled, and the caller writes `min`/`max`/`value` back. Finger 1 then moves: Slider sends `onInput` with its buffer, so every seam except the held one still has its pre-rescale value, and its bounds are the old `lo`/`hi`. `seamInput` no longer sees an edge drag, so it builds `withSeams(committed, seams)`: the rescaled seams go back to their old places, which can lie past the new `max`. On release `seamCommit` sends that to `onChange`. The result is bands outside `[min, max]` and a rescale undone everywhere but the edges. The reverse order does the same thing: edge first, then a seam press while it runs, then the edge released. What should happen: a seam drag that began before or during an edge drag should be dropped (or rebased) once the range changes, not committed.
- evidence: read (useThumbDrags.ts:64-81 buffers every thumb at press; useBandDraft only ignores seam callbacks while `sessionRef.current?.active`)
- severity: medium
- fix: packages/ui/src/components/BandEditor/useBandDraft.ts
- size: function
- cause: guard only covers the overlap, not a seam drag spanning an edge commit
- confidence: likely

## One-shot edits made mid-drag are overwritten by the drag's commit
- where: packages/ui/src/components/BandEditor/bandCommands.ts:114 (onRootKeyDown), packages/ui/src/components/BandEditor/useBandDraft.ts:93 (seamCommit)
- scenario: With the mouse holding a seam drag (draft set, `draft.from` = the bands at the drag's start), the user presses `x` (or `s`, or `l`) on the keyboard. `onRootKeyDown` is not gated on a drag being in progress, so `mergeBand(committed, …)` commits a list one band shorter and the caller writes it back. On release, `seamCommit` runs `withSeams(draftRef.current.from, seams)` over the stale, pre-merge list and sends it to `onChange`, so the merged band comes back. An edge drag does the same: its `latest` was fitted from the press-time `committed`. What should happen: refuse the band keys while a draft exists, or end the drag first.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx, packages/ui/src/components/BandEditor/bandCommands.ts
- size: line
- cause: commands not gated on an in-flight drag
- confidence: likely

## Returning a seam to its start mid-drag turns pointer events back on under the drag
- where: packages/ui/src/components/BandEditor/useBandDraft.ts:76 (seamInput), packages/ui/src/components/BandEditor/BandEditor.tsx:146 (data-dragging)
- scenario: Drag a seam away and back to where it began without letting go. `seamInput` drops the draft (`setDraft(null)`), so `data-dragging` leaves the root while the drag is still running. `.root[data-dragging] * { pointer-events: none }` stops applying, and the bands under the pointer pick up their hover fill and `grab` cursor. Those are the per-frame flashes the stylesheet rule was written to prevent. The root's `ew-resize` / `grabbing` cursor goes as well. Moving on again puts the attribute back, so the cursor and hover fill flicker as the pointer crosses the start point. What should happen: the root should stay marked as dragging until the gesture ends, even when no draft is drawn.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/useBandDraft.ts, packages/ui/src/components/BandEditor/BandEditor.tsx
- size: function
- cause: "dragging" derived from the draft rather than the gesture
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

<!-- done: 3 findings, files read: 16 -->
