## A key edit (`l`, `s`, `x`/Delete) made during a seam, band or edge drag is reverted by that drag's commit
- where: packages/ui/src/components/BandEditor/bandCommands.ts:107 (onRootKeyDown)
- scenario: press a seam (or band body) and drag it; with the pointer still down, press `l` on the selected band. `lockAt` commits a locked copy of `committed` through `onChange` and the caller stores it. On release, `seamCommit` rebuilds the bands from `draftRef.current.from`, the bands captured when the drag began (unlocked), and sends those through `onChange`, so the lock is lost. With `s` or `x` the split/merge is likewise undone at release, and in the meantime the Slider's thumb count changes under the running thumb drag, so `seamInput` calls `withSeams(committed, seams)` with one seam too few and the last band's `from` becomes `undefined`. An edge drag does the same: its `fit` closes over the press-time `committed`, so `onRangeChange` at release overwrites the lock/split. With `onInput` given, the key edit also commits the mid-drag preview as a separate `onChange`, so one drag sends two commits. Key commands should be refused while a draft or edge session is running (or the drag canceled first).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/BandEditor/bandCommands.ts, packages/ui/src/components/BandEditor/BandEditor.tsx, packages/ui/src/components/BandEditor/useBandDraft.ts
- size: function
- cause: one-shot commands not gated on a drag in progress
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

<!-- done: 1 findings, files read: 16 -->
