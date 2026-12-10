## A bare `AUTO` written at a group path with no auto leaf under it adds the group path itself to the auto set
- where: packages/labkit/src/config/autoConfig.ts:162 (applyConfigWrite)
- scenario: schema `grid: f.group({ size: f.number(10).auto(), gap: f.number(2).auto() })`, both pinned (autoPaths `[]`). `setConfig('grid', AUTO)` → `group` is false because no `grid.*` path is currently auto, so the write is handled as a leaf write: `withoutAuto` pushes `'grid'` into `unpin` and `next` becomes `['grid']`. The function's own doc says "A bare `AUTO` at a group path changes nothing", and the ruling in docs/unruled.md (2026-11-22) covers only the case where some leaf under the group is auto. The result is a stray `'grid'` entry in the trial's auto set. No schema leaf owns it, so `resolveAutoConfig` ignores it, but it is persisted. A later write at `grid.size` does not clear it (`under('grid.size')` does not match `'grid'`), and anything that asks `auto.has('grid')` reads the group as auto.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/autoConfig.ts
- size: function
- cause: "has auto paths below it" used as the test for "is a group"; a fully pinned group looks like a leaf
- confidence: sure

## A resolver that reads its own key throws "auto resolver cycle"
- where: packages/labkit/src/config/autoConfig.ts:118 (demand, get trap)
- scenario: `size: f.number(10).auto((c) => (c.size as number | undefined) ?? 10)`, or any resolver that reads its own key as a fallback. While `size` resolves, `get('size')` calls `need('size')`. `size` is in flight, so it throws `[labkit] auto resolver cycle at "size"`. The `has`, `ownKeys` and `getOwnPropertyDescriptor` traps instead treat an in-flight key as absent (`settle` skips `resolving`). So `'size' in c` is false while `c.size` throws: two answers to the same question. The error escapes `resolveAutoConfig` and breaks the trial's config read.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/autoConfig.ts
- size: line
- cause: get trap forces in-flight keys where the other traps skip them
- confidence: sure

## Files read
packages/labkit/src/config/auto.ts
packages/labkit/src/config/autoConfig.ts
packages/labkit/src/config/autoReports.ts
packages/labkit/src/config/baseNode.ts
packages/labkit/src/config/builder.ts
<!-- done: 2 findings, files read: 5 -->
