# Findings: ui.components.BandEditor

## `s` throws when `selectedIndex` is negative (e.g. -1 from `findIndex`)
- where: packages/ui/src/components/BandEditor/bandCommands.ts:113 (createBandCommands → onRootKeyDown)
- scenario: a consumer holds "no selection" as `selectedIndex={-1}` (what `findIndex` returns on a miss). Pressing `s` with focus in the editor passes the guard `selectedIndex >= committed.length` (only the upper bound is checked) and calls `bandBounds(committed, -1, min, max)`, which reads `bands[-1].from` and throws a TypeError out of the key handler. Expected: nothing happens, as `x` (mergeBand returns the input for `index <= 0`) and `l` (toggleLock returns the input for a missing band) already do for the same value.
- evidence: read (`bandBounds` in packages/quantity/src/bands.ts:30 indexes `bands[index]` for any index but 0)
- severity: medium
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: line
- cause: one-sided index bound
- confidence: sure

## Selection is controlled-only: omitted `selectedIndex` silently disables selection, `s`, `x` and `l`
- where: packages/ui/src/components/BandEditor/BandEditor.tsx:111 (BandEditor), packages/ui/src/components/BandEditor/bandCommands.ts:107 (onRootKeyDown)
- scenario: a consumer renders `<BandEditor value onChange …/>` without `selectedIndex` / `onSelectionChange` (both optional in `BandEditorProps`), as the `EditATonesRamp` story does. Clicking a band highlights nothing, and `s`, `x`/Delete and `l` all return at `selectedIndex === null || undefined`, so the merge, key split and key lock the component's gesture table advertises never work and nothing warns. Expected: the editor keeps its own selection when the prop is absent (uncontrolled fallback), or the props are required.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx, packages/ui/src/components/BandEditor/bandCommands.ts
- size: function
- cause: no uncontrolled selection state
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
