# BandEditor findings

## BandEditor draws its own drag draft even when the caller passes `onInput` / `onRangeInput`, against the edit protocol
- where: packages/ui/src/components/BandEditor/BandEditor.tsx:132 (BandEditor, `const bands = draft?.bands ?? committed`)
- scenario: a caller passes `onInput` and writes back a different preview (it clamps a seam, rejects the move, or delays the write). `docs/conventions.md` ("Edit callbacks") says "Given `onInput`, the caller owns the preview: the control draws `value`". BandEditor instead draws `draft.bands`, along with `draft.range` / `draft.axis` for an edge drag. The caller's value is ignored until the drag ends, so a clamped or rejected preview still shows the raw pointer position. The comment at that line says this was done on purpose ("whether or not the consumer wires `onInput`"), so the convention and the control give two different answers to the same question.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx, packages/ui/src/components/BandEditor/useBandDraft.ts
- size: function
- cause: draft drawn without checking whether the caller owns the preview
- confidence: sure

## `s` with a `selectedIndex` past the last band throws, though `l` and `x` guard the same case
- where: packages/ui/src/components/BandEditor/bandCommands.ts:96 (createBandCommands → onRootKeyDown, `s` branch)
- scenario: a controlled caller shrinks `value` (resets it to fewer bands, or merges outside the control) and keeps its `selectedIndex`, say 3 with 2 bands left. Pressing `s` calls `bandBounds(committed, 3, …)`, which reads `bands[3].from` on `undefined` and throws a TypeError inside the keydown handler. With the same state, `l` is a no-op (`toggleLock` checks `bands[index] === undefined`) and so is `x` (`mergeBand` checks `index >= bands.length`). `s` should be a no-op as well.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: line
- cause: unchecked index on the split path
- confidence: sure

## A mouse press on an unselected band calls `onSelectionChange` twice with the same index
- where: packages/ui/src/components/BandEditor/bandCommands.ts:61 (onBandPointerDown, onBandFocus)
- scenario: click band 2 while band 0 is selected. `pointerdown` runs `onBandPointerDown(2)` → `onSelectionChange(2)`. The button then takes focus before React re-renders, and `onBandFocus(2)` reads the same stale `selectedIndex` (0), so it calls `onSelectionChange(2)` again. A caller that records each selection change (an undo entry, an analytics event, a fetch) gets a duplicate for every click.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: function
- cause: two handlers compare against one render's stale selectedIndex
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
