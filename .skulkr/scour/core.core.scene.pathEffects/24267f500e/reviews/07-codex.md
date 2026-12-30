## A scene subscriber can send an override notice before later scene subscribers run
- where: packages/core/src/core/scene/notifier.ts:112 (whenSettled)
- scenario: A scene change subscriber sets a pose override during the scene notification. The override's subscribers run synchronously inside that subscriber, before the rest of the scene subscribers see the change. The settled notification should wait for the in-progress subscriber pass.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: immediate dispatch ignores the active subscriber pass
- confidence: sure

## A decoration starting exactly at a pen lift bridges the gap
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:79 (liftsWithin)
- scenario: Lay two 10-unit items on `M0 0 L10 0 M20 0 L30 0` with the underline enabled only on the second item. Its ribbon starts at distance 10. The lift is excluded from the cuts, and the default sample at distance 10 is the end of the first segment (x=10). The next sample is on the second segment, so the underline spans the gap. It should start at x=20.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing after-station selection at the ribbon start
- confidence: sure

## Overlapping repeats interleave paint across copies of a multipart shape
- where: packages/core/src/core/scene/pathEffects/effects.ts:151 (effectParts)
- scenario: Repeat a two-part source whose first part is a wide opaque background and whose second is a narrow foreground stripe on its right. Use a straight path and enough copies that the next copy's background overlaps the previous copy's stripe. The implementation emits every background before every stripe, so the previous copy's stripe shows on top of the next copy. Painting the source as a copy at each station should preserve the source's part order within each successive copy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: part-major output order
- confidence: sure

## A documented unlimited repeat count fails the SVG live-effect round trip
- where: packages/core/src/core/scene/pathEffects/effects.ts:85 (KINDS)
- scenario: Create a repeat with `spacing: 8, count: Infinity`. The inherited count documentation treats non-finite counts as unset and repeat geometry places as many copies as fit. SVG preserves Infinity with the snapshot codec, but the finite-only count check rejects it on import, so the effect reopens as static geometry instead of a live repeat.
- evidence: read
- severity: low
- fix:
- size: line
- cause: saved option validation disagrees with documented geometry semantics
- confidence: sure

## A grid rule cannot clear optional node data
- where: packages/core/src/core/scene/outputGrid.ts:56 (applied)
- scenario: A scene uses `TData = LabelData | undefined`. A stored rule returns `{ data: undefined }` to clear a label whose snapped size is zero. That result typechecks, but the grid code treats it as if the rule omitted data and keeps the old label on both load and commit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing property and explicit undefined treated alike
- confidence: sure

## A subsequently registered last-order pass can leave committed nodes off the grid
- where: packages/core/src/core/scene/outputGrid.ts:23 (QUANTIZE_PASS_ORDER)
- scenario: A consumer adds a final geometry pass with the valid order `Infinity` after constructing a scene with a grid. Both passes have the same order, so registration order puts the consumer's pass after quantization. If it changes a width to 10.5 on a unit grid, that width is committed as-is, even though the quantize pass promises to run over the writes of every preceding pass.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/editPass.ts
- size: design
- cause: terminal pass implemented as a tieable numeric priority
- confidence: sure

## Symbol-keyed plain node data disappears from in-memory snapshots
- where: packages/core/src/core/scene/owned.ts:54 (detachIn)
- scenario: A plugin keeps its node metadata under a symbol on a plain data object. The scene accepts that typed object and exposes the metadata through the live node. In an in-memory `scene.toJSON()` snapshot the property is missing because only string keys are copied. The same omission in the freeze walk leaves plain metadata objects under symbol keys mutable in development.
- evidence: read
- severity: low
- fix:
- size: function
- cause: plain-value traversal enumerates only string keys
- confidence: sure

## A malformed saved removal rebuilds as a runnable history op
- where: packages/core/src/core/scene/opTable.ts:159 (rebuild)
- scenario: Open a history containing a saved `kit:remove` with valid node records but a missing `detached` list. The node-name check succeeds and the bad entry is restored even in best-effort mode. Undo then throws when removal replay reads `detached`, leaving the entry on the stack. The bad payload should be reported as malformed at rebuild so recovery can handle it.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/opMemory.ts
- size: function
- cause: history rebuild checks node names without checking required removal structure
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

<!-- done: 8 findings, files read: 16 -->
