## A seam or band drag released where it started leaves the draft set forever, and the whole editor stops taking the pointer
- where: packages/ui/src/components/BandEditor/useBandDraft.ts:74 (seamInput / seamCommit)
- scenario: Drag a seam (or an interior band body) away and back so it ends on its starting value. Snapping to a tick makes this easy, since seams usually sit on ticks. The Slider's thumb drag (`useThumbDrags.finish`: `if (commit) { if (!same) h.onChange(...) ; return; }`) and its region drag (`useRegionDrag` onEnd: `if (latest && !sameThumbValues(latest, thumbs)) onChange(latest)`) send neither `onChange` nor `onCancel` when the release value equals the start. The last `onInput` back to the start passed `seamInput`'s guard: it compares against `current.bands`, the previous moved draft, not against `committed`. So `setDraft({...})` ran, and with no `seamCommit` or `seamCancel` to follow, `draft` is never cleared. BandEditor then keeps drawing `draft.bands` instead of `value`, so later consumer changes to `value` don't show. The ghost stays drawn, and `data-dragging` stays set on the root. `.root[data-dragging] * { pointer-events: none }` then makes every band, seam, edge and the ruler ignore the pointer until a keyboard edit or another drag clears it. Expected: a drag that ends unchanged clears the draft.
- evidence: read (useThumbDrags.ts:20-27, useRegionDrag.ts:86-89, BandEditor.module.css:14)
- severity: high
- fix: packages/ui/src/components/BandEditor/useBandDraft.ts
- size: function
- cause: draft cleared only on onChange/onCancel, which Slider skips for an unchanged release
- confidence: likely

## A stale `selectedIndex` past the last band makes `s` throw, and `l` sends a no-op `onChange`
- where: packages/ui/src/components/BandEditor/bandCommands.ts:93 (onRootKeyDown)
- scenario: The consumer replaces `value` with fewer bands (for example, loads another preset) but keeps `selectedIndex` at 3 while only 2 bands remain. Pressing `s` calls `bandBounds(committed, 3, …)`, which reads `bands[3].from` and throws a TypeError out of the key handler. Pressing `l` (with `onRangeChange`) calls `onChange(toggleLock(committed, 3))`; `toggleLock` returns the same array, but nothing checks for `===`, so `onChange` fires for an edit that changed nothing. That breaks the edit protocol ("never for one that changed nothing"). Expected: an out-of-range selection is ignored, as `mergeBand` already does.
- evidence: read
- severity: medium
- size: line
- cause: selectedIndex not range-checked; missing `===` no-op check on lock
- confidence: sure

## BandEditor draws its own draft even when the caller passes `onInput` / `onRangeInput`, against the kit's edit protocol it cites
- where: packages/ui/src/components/BandEditor/BandEditor.tsx:146 (`bands = draft?.bands ?? committed`, and `drawnAxis` from `draft.range`)
- scenario: `docs/conventions.md` "Edit callbacks" says: "Given `onInput`, the caller owns the preview: the control draws `value`", and "The caller's value wins". BandEditor's props doc points at that protocol, but the editor draws the draft whether or not `onInput` is given. A caller that clamps or refuses seam moves in `onInput`, say one keeping a minimum band width, writes back the value it kept, yet the control shows the raw drag until release and then jumps. The same happens for an edge drag with `onRangeInput`. Slider, the control underneath, follows the protocol, so two controls answer one rule two ways.
- evidence: read
- severity: medium
- size: function
- cause: draft drawn unconditionally instead of only when no onInput is given
- confidence: likely

## A second finger can start an edge drag mid seam drag (or the reverse), and the two overwrite one draft
- where: packages/ui/src/components/BandEditor/useBandDraft.ts:52 (drag) and :70 (seamInput)
- scenario: `drag` refuses a second press only while an edge session is active, and the Slider's own `busy` check covers only its own drags. With one finger on a seam and another on a range end, `rangeInput` replaces the seam draft, dropping its `from`. `seamInput` then builds `withSeams(committed, seams)` from Slider thumbs whose values came from the rescaled edge draft, so it mixes committed bands with rescaled seams. The seam commit is then measured against the wrong base.
- evidence: read
- severity: low
- size: function
- cause: seam and edge drags don't exclude each other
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

<!-- done: 4 findings, files read: 16 -->
