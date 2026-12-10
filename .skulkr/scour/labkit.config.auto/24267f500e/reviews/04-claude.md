## A bare `AUTO` written at a group with no auto leaf beneath it adds the group's own path to the auto set
- where: packages/labkit/src/config/autoConfig.ts:157 (applyConfigWrite)
- scenario: a trial with `grid: f.group({ size, color })`, every leaf pinned (`autoPaths = []`); the instrument or chrome calls `setConfig('grid', AUTO)`. `group` is computed as `isAuto(value) && autoPaths.some(p => p.startsWith('grid.'))`, which is false because nothing under `grid` is auto yet, so `withoutAuto` pushes `'grid'` into `unpin` and the result is `autoPaths = ['grid']`. The doc comment, and the ruling in docs/unruled.md (round 69), say that a bare `AUTO` at a group path changes nothing. Here the store instead persists a non-leaf path in `record.auto`. No leaf reads it (`resolveAutoConfig` matches only leaf paths). It survives a later pin of `grid.size`, because `under('grid.size')` does not match `'grid'`, so the trial record holds a junk entry and allocates a new record for a write that did nothing. When a leaf under the group is auto, the same call is a no-op, so one call means two different things depending on unrelated state.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/autoConfig.ts
- size: function
- cause: a group is detected only by the auto paths beneath it, so a fully pinned group looks like a leaf
- confidence: sure

## A stored auto path for a leaf that cannot be auto still drops its value, so the instrument reads `undefined` while the panel shows the leaf pinned
- where: packages/labkit/src/config/autoConfig.ts:56 (resolveAutoConfig)
- scenario: a trial's `auto` list is persisted with the record. Suppose the list holds `'count'`, either from an earlier schema in which `count` had `.auto()`, or from an instrument calling `setConfig('count', AUTO)` on a pinned-only leaf (`applyConfigWrite` has no schema and accepts the write). `resolveAutoConfig` takes every leaf in `autoPaths` without checking `prefCanAuto(leaf)`. It drops `count` from the config and writes back `prefAutoValue(leaf, undefined)`, which is `undefined` for a leaf with no `auto`, so the instrument receives no `count`. `BaseNode.auto`'s doc promises that a pinned-only leaf never hands the instrument `undefined`. Meanwhile `rowAuto.ts:72` gates on `prefCanAuto`, so the row shows a pinned value and offers no toggle to undo it: the panel and the instrument give two different answers to whether the leaf is auto, and the user cannot repair it from the UI. `withAutoReports` likewise accepts reports for such a path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/autoConfig.ts, packages/labkit/src/config/autoReports.ts
- size: line
- cause: the auto set is not filtered by whether the schema lets each leaf be auto
- confidence: likely

## Files read
packages/labkit/src/config/auto.ts
packages/labkit/src/config/autoConfig.ts
packages/labkit/src/config/autoReports.ts
packages/labkit/src/config/baseNode.ts
packages/labkit/src/config/builder.ts

<!-- done: 2 findings, files read: 5 -->
