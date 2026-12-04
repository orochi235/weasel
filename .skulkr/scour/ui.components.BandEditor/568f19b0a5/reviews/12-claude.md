## A one-shot key or right-click edit made mid-drag is undone when the drag commits
- where: packages/ui/src/components/BandEditor/bandCommands.ts:107 (onRootKeyDown), packages/ui/src/components/BandEditor/useBandDraft.ts:84 (seamCommit)
- scenario: drag a seam or band body (draft set, `draft.from` = the bands at the drag's start), and while still holding press `l` on the selected band (or `x`, or `s`). The lock/merge/split goes out through `onChange` and the consumer stores it. On release `seamCommit` builds `withSeams(draftRef.current.from, seams)` from the bands as they were before the key, so its `onChange` drops the lock, resurrects the merged band, or removes the split. An edge drag does the same: `rangeCommit` sends the press-time `committed` refitted (RangeEdgeHandle `fit` closes over it), so a lock toggled mid-drag is lost. Should: either refuse one-shot edits while a draft or edge session is live, or rebase the drag onto the new committed bands.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/bandCommands.ts, packages/ui/src/components/BandEditor/BandEditor.tsx, packages/ui/src/components/BandEditor/useBandDraft.ts
- size: function
- cause: one-shot commands not gated on an active drag
- confidence: likely

## Without a controlled `selectedIndex`, a band click selects nothing and `x` / `s` / `l` do nothing
- where: packages/ui/src/components/BandEditor/bandCommands.ts:110 (onRootKeyDown)
- scenario: a consumer renders `<BandEditor value onChange onSelectionChange={log} />` without `selectedIndex` (it is optional). Clicking a band publishes the index, but no band is ever drawn selected (`BandStrip` compares against the `undefined` prop) and `onRootKeyDown` returns at `selectedIndex === undefined`, so the gesture table's "click a band | select it", "`s` split the selected band" and "`x` / Delete merge" silently do nothing. Should: keep an internal selection when the prop is `undefined` (controlled when given), or the docs and prop type should say selection must be controlled for those keys to work.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx
- size: function
- cause: selection is controlled-only with an optional prop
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
