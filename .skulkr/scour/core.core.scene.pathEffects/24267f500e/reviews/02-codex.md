# `core.core.scene.part2_2`

**Frozen SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Option propagation and defaults across public entry points, followed by user-visible correctness and reliability.  
**Basis** Static review of the supplied snapshot. The snapshot has no Git metadata for independent SHA verification.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 3 | 3 |

## SCENE-GRID-ANCHOR — A resize can jump when committed

**Severity** Medium  
**Location** `packages/core/src/core/scene/outputGrid.ts:76`

**Behavior.** A resize can move the edge the drag held fixed and commit a different pose from the last preview.

**Evidence.** `quantizedPreview` and `quantizedNodePose` forward the resize anchor to `storedOf` at lines 121 and 134. The post-edit pass calls `storedOf` again at line 76 with the anchor omitted, which selects the documented top-left default. For example, with a pitch of 10 and an idempotent rule that snaps the held edge, a left-handle resize can preview a width-6 box at `x = 4` with its right edge at 10. The same rule on commit snaps the left edge to 0, moving the right edge to 6. The resize action and command replay both use the anchored preview calculation before committing through the scene.

## SCENE-OP-RECEIVER — Registered operation methods lose `this` during history execution

**Severity** Medium  
**Location** `packages/core/src/core/scene/opTable.ts:86`

**Behavior.** A custom operation whose methods use the handler object as `this` can throw on a standalone `scene.recordOp` call or during undo and redo. The same operation can apply successfully inside `scene.batch`.

**Evidence.** The direct path calls `handler.apply(payload)` at line 120, preserving the receiver. The history path at line 86 selects `handler.apply` or `handler.revert` with a conditional expression and calls the resulting function without a receiver. The recorder uses the direct path for edits collected in a batch and sends standalone edits through the history operation when no edit pass is installed.

## SCENE-TEXT-RIBBON-END — Fit spacing can shorten a continuous decoration

**Severity** Low  
**Location** `packages/core/src/core/scene/pathEffects/textAlongBands.ts:45`

**Behavior.** With `overflow: 'fit'`, a continuous underline, overline, or strikethrough can end early when a shorter item overlaps a longer preceding item.

**Evidence.** `textAlong.ts:106`–`:111` limits negative spacing so item centers stay in order. Item ends can still fall out of order. On a straight 15-unit track, items of lengths 20 and 2 get a gap of −7, so their extents are `0..20` and `13..15`. Both centers are on the track, so both items are kept. When their matching full-width bands join, line 45 replaces the first band's endpoint of 20 with 15, cutting five units from the decoration.

## Files read

- `packages/core/src/core/scene/outputGrid.ts`
- `packages/core/src/core/scene/pathEffects/tween.ts`
- `packages/core/src/core/scene/outerOps.ts`
- `packages/core/src/core/scene/pathEffects/derive.ts`
- `packages/core/src/core/scene/pathEffects/effects.ts`
- `packages/core/src/core/scene/pathEffects/source.ts`
- `packages/core/src/core/scene/opTable.ts`
- `packages/core/src/core/scene/notifier.ts`
- `packages/core/src/core/scene/owned.ts`
- `packages/core/src/core/scene/pathEffects/textAlongBands.ts`
- `packages/core/src/core/scene/pathEffects/textAlong.ts`
- `packages/core/src/core/scene/nodeTypes.ts`
- `packages/core/src/core/scene/outsideReads.ts`
- `packages/core/src/core/scene/pathEffects/index.ts`
- `packages/core/src/core/scene/pathEffects/foundHidden.ts`

<!-- done: 3 findings, files read: 15 -->
