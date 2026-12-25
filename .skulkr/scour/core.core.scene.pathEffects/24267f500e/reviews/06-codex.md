## Reloading a document can move locked nodes that grid edits left alone
- where: packages/core/src/core/scene/outputGrid.ts:106 (quantizedSpecs)
- scenario: With the documented size-snapping rule, lock a mark whose width is 13, then set a grid with pitch 10. The edit pass skips the locked mark, so saving records width 13. Loading the saved document applies the rule to every spec and changes that mark to width 10. The saved and reopened document should agree.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts
- size: function
- cause: load-time quantization ignores effective locks
- confidence: sure

## An effect reader can keep an outline from the source's old layer
- where: packages/core/src/core/scene/pathEffects/derive.ts:111 (current)
- scenario: A custom EffectSourceReader returns different outlines for a source on the draft and final layers. Derive a roughen effect on that source, then move the root source to the final layer with scene.setLayer. The scene invalidates its dependent memo but changes the source node's layer in place. With matching pose, data, path and inherited paint, the effect's private cache returns the old outline. The reader should run again on the final layer.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: dependency cache omits layer
- confidence: sure

## A text decoration paints across the gap between disconnected subpaths
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:64 (ribbonPart)
- scenario: Lay underlined text across a compound guide such as M0 0 H50 M150 0 H200, with the underline spanning distance 50. The run exposes a lift at that station, but the ribbon samples both sides into a single polygon, drawing an underline across the 100-unit empty gap. The decoration should break and resume on the second subpath.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: ribbon sampling ignores pen lifts
- confidence: sure

## Fitting text can shorten a decoration that still belongs to a wider item
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:45 (bandParts)
- scenario: Lay two underlined items of widths 30 and 10 on a 22-unit straight path with fit enabled. Their gap is -18, so the bands span 0..30 and 12..22, and both item centers fit. Joining the bands replaces the first band's end with 22, losing the underline under the first item's final eight units even though the full first item is kept.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: joining overwrites the earlier ribbon end
- confidence: sure

## Different registered op kinds can merge into the same undo entry
- where: packages/core/src/core/scene/opTable.ts:88 (coalesceKeyFor)
- scenario: Register separate absolute-value edits for a shape and its border, with kinds app:style and app:style:border and respective keys border:box1 and box1. Record one of each within the coalescing window. Both keys become app:style:border:box1, and history retains only the first base op and the last forward op. Undo leaves the border edit in place because it reverts only the shape edit.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: ambiguous delimiter in composite coalescing key
- confidence: sure

## An outer op's non-scene change can disappear from undo
- where: packages/core/src/core/scene/outerOps.ts:80 (causing)
- scenario: Apply a reversible editor op that changes a scene node's pose and updates an adapter-owned value, with an inverse for both writes. The pose edit is captured, so the history entry keeps only the pose op. Undo restores the pose and leaves the adapter-owned value set. The outer op API accepts both writes and undo should restore both.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: design
- cause: captured scene ops replace the whole outer op
- confidence: sure

## Settled callbacks have different error behavior inside and outside an edit
- where: packages/core/src/core/scene/notifier.ts:89 (whenSettled)
- scenario: Call whenSettled with a callback that throws. Inside deferred, the callback's exception is logged and does not escape the edit; outside a hold, the same callback throws into its caller. The documented logging guarantee applies in both cases.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: immediate callbacks bypass the guarded dispatch
- confidence: sure

## Files read

packages/core/src/core/scene/nodeTypes.ts
packages/core/src/core/scene/notifier.ts
packages/core/src/core/scene/opMemory.ts
packages/core/src/core/scene/opTable.ts
packages/core/src/core/scene/outerOps.ts
packages/core/src/core/scene/outputGrid.ts
packages/core/src/core/scene/outsideReads.ts
packages/core/src/core/scene/owned.ts
packages/core/src/core/scene/pathEffects/derive.ts
packages/core/src/core/scene/pathEffects/effects.ts
packages/core/src/core/scene/pathEffects/foundHidden.ts
packages/core/src/core/scene/pathEffects/index.ts
packages/core/src/core/scene/pathEffects/source.ts
packages/core/src/core/scene/pathEffects/textAlong.ts
packages/core/src/core/scene/pathEffects/textAlongBands.ts
packages/core/src/core/scene/pathEffects/tween.ts

<!-- done: 7 findings, files read: 16 -->
