## A bare `AUTO` at a group path with no auto leaf under it adds the group path itself to the auto set
- where: packages/labkit/src/config/autoConfig.ts:168 (applyConfigWrite)
- scenario: schema `grid: f.group({ size: f.number(4).auto(), gap: f.number(2).auto() })`, both pinned (autoPaths `[]`); `setConfig('grid', AUTO)`. `group` is false because no auto path starts with `grid.`, so `withoutAuto` pushes `'grid'` into `unpin` and the result's autoPaths is `['grid']`. The doc says "A bare `AUTO` at a group path changes nothing", and the 2026-11-22 ruling covers only the case where a leaf under the group is already auto. The trial now persists a non-leaf path in its auto set: `resolveAutoConfig` ignores it, so nothing reads auto, but the set differs from the one the same write gives once any child is auto (the outcome depends on unrelated state), and a later `setConfig('grid.size', AUTO)` then makes `group` true for every following bare-group write.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/autoConfig.ts
- size: function
- cause: telling a group from a leaf by existing auto descendants
- confidence: sure

## A pin and re-unpin batched into one render keeps the old auto stretch's report
- where: packages/labkit/src/config/autoReports.ts:34 (advance)
- scenario: path `count` is auto, and the instrument has reported `12`. In one batched update (one event handler, or `applyConfigWrite` called twice before a render) the path is pinned and then set auto again. The next render's `auto` set still holds `count`, so `advance` never counts a new stretch. The epoch doesn't change, and `reports` keeps showing `12` from before the pin, which contradicts the docstring: "pinning a path ends its report, so going auto again shows nothing until the instrument reports afresh". The stretch count comes from render-observed set differences, so a pin that no render saw is lost.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/autoReports.ts
- size: design
- cause: stretch boundaries inferred from rendered snapshots
- confidence: likely

## Files read
packages/labkit/src/config/auto.ts
packages/labkit/src/config/autoConfig.ts
packages/labkit/src/config/autoReports.ts
packages/labkit/src/config/baseNode.ts
packages/labkit/src/config/builder.ts

<!-- done: 2 findings, files read: 5 -->
