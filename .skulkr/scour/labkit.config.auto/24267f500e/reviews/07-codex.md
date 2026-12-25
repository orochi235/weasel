## Spreading config inside an auto resolver can produce an ordering-dependent cycle
- where: packages/labkit/src/config/autoConfig.ts:160 (demand)
- scenario: Number settings `a` and `b` are both unpinned, with resolvers `c => Number(({...c}).fallback)` and `c => Number(c.a)`, respectively, and a pinned numeric fallback. With `a` declared first, spreading forces `b`, which then reads the in-flight `a` and throws. With `b` first, the spread skips in-flight `b` and both resolve. The actual value dependency runs from `b` to `a`, and the outcome should follow the documented declaration-order independence.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: enumeration forces unrelated resolvers while skipping in-flight paths
- confidence: sure

## An auto resolver can miss a nested auto value when its group is absent
- where: packages/labkit/src/config/autoConfig.ts:138 (demand)
- scenario: Resolve an older stored config with no `grid` key, marking both `count` and `grid.size` auto. If `count` uses `(c.grid as { size: number } | undefined)?.size ?? 1` and the size resolver returns 8, declaring count first gives 1 and declaring grid first gives 8. The resolver should see 8 in either order. The exported resolution helper accepts the old config directly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested demand views require a group to exist before its resolver can create it
- confidence: sure

## Writes can record pinned-only settings as auto
- where: packages/labkit/src/config/autoConfig.ts:210 (applyConfigWrite)
- scenario: An instrument calls `setConfig('count', AUTO)` for `count: f.number(5)`. The writer adds count to the trial's auto set, but resolution keeps its stored value because the leaf did not opt into auto. A later `reportAuto('count', 9)` can then overlay 9 in the as-run config even though the instrument read 5. The pinned-only setting should never join the auto set.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sentinel acceptance checks leaf existence instead of auto eligibility
- confidence: sure

## Auto reports retain values after their paths are pinned
- where: packages/labkit/src/config/autoReports.ts:65 (useAutoReports)
- scenario: Report a computed object for an auto setting, pin that setting, and leave the trial mounted. The report disappears from the returned map but its object stays strongly referenced by held state until another report for that path arrives or the trial unmounts. Calling report while pinned also stores the payload despite the documented promise to ignore pinned reports.
- evidence: read
- severity: low
- fix:
- size: function
- cause: report filtering only changes the returned map
- confidence: sure

## Enum relabeling can write values outside the inferred config type
- where: packages/labkit/src/config/builder.ts:135 (EnumNode.labels)
- scenario: Relabel `f.enum('fast', ['fast', 'accurate'])` with `[{ value: 'fast', label: 'Fast' }, { value: 'precise', label: 'Precise' }]`. The chain typechecks, the resolved options offer Precise, and picking it writes a value outside the inferred `'fast' | 'accurate'` type. An instrument indexing a record keyed by that union receives undefined. The relabeling method should preserve the declared choice values.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replacement options are typed with unrestricted string values
- confidence: sure

## Files read

packages/labkit/src/config/asker.ts
packages/labkit/src/config/auto.ts
packages/labkit/src/config/autoConfig.ts
packages/labkit/src/config/autoReports.ts
packages/labkit/src/config/baseNode.ts
packages/labkit/src/config/boundAction.ts
packages/labkit/src/config/builder.ts

<!-- done: 5 findings, files read: 7 -->
