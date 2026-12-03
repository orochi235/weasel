## A seam or band drag released where it started leaves the draft stuck, and the whole editor stops taking the pointer
- where: packages/ui/src/components/BandEditor/useBandDraft.ts:73 (seamInput / seamCommit)
- scenario: Drag a seam (or an interior band body) away and back to where it started before releasing. With `snap` on (the default) this is easy: a seam that starts on a tick, like the story's LADDER seam at 1/12 with a tick at 1/12, snaps back onto it once the pointer comes back within ~6px. On the way out, `seamInput` sets a draft. On the way back, `seamInput` gets the original seams: they differ from `current.bands`, so it sets a draft again, now holding the original bands. On release, Slider's `finish` (useThumbDrags.ts:23) and the region drag's `onEnd` (useRegionDrag.ts:88) call neither `onChange` nor `onCancel`, because the values match the start. `seamCommit` and `seamCancel` therefore never run, and `draft` stays non-null for good. The root keeps `data-dragging`, so `.root[data-dragging] * { pointer-events: none }` kills every band, seam, edge and ruler click. The ghost stays drawn, and the bands keep coming from the stale `draft.bands` rather than `value`, so later external value changes don't show. It should end with the draft cleared and no commit.
- evidence: read
- severity: high
- fix: packages/ui/src/components/BandEditor/useBandDraft.ts (clear the draft when seamInput lands back on the starting seams, or in seamInput's no-op path), possibly packages/ui/src/components/Slider/useThumbDrags.ts / useRegionDrag.ts if Slider should signal an unchanged end
- size: function
- cause: draft cleared only by onChange/onCancel, which Slider skips for an unchanged drag
- confidence: sure

## BandEditor draws its own draft even when the caller passes `onInput`, against the edit protocol
- where: packages/ui/src/components/BandEditor/BandEditor.tsx:135 (bands = draft?.bands ?? committed)
- scenario: A caller passes `onInput` and writes back a constrained preview, for example rounding seams to a grid or refusing one seam's move. The convention (`docs/conventions.md`, "Edit callbacks": "Given `onInput`, the caller owns the preview: the control draws `value`") says the strip should show the caller's value. BandEditor shows `draft.bands` whatever `value` says, so the caller's correction is invisible until release. The edge drag behaves the same way through `draft.range`/`draft.bands`. Two answers to one question, "who draws the preview": Slider and the protocol give one, BandEditor the other.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx, packages/ui/src/components/BandEditor/useBandDraft.ts
- size: function
- cause: draft always preferred over value
- confidence: sure

## `s` throws when `selectedIndex` is past the last band
- where: packages/ui/src/components/BandEditor/bandCommands.ts:94 (onRootKeyDown → bandBounds)
- scenario: A controlled `selectedIndex` goes stale when the consumer replaces `value` with fewer bands (a reset or a preset load) without resetting the selection, e.g. selectedIndex 3 with 2 bands. Pressing `s` calls `bandBounds(committed, 3, …)`, which reads `bands[3].from` on `undefined` and throws a TypeError from the key handler. The same happens with an empty `value` (which unruled.md treats as a valid "not yet loaded" state) and any selectedIndex: `index === bands.length - 1` is false, so `bands[index + 1].from` throws. `l` (toggleLock) and `x` (mergeBand) already guard the index, so `s` should be a no-op here too.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: line
- cause: unguarded index into committed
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
