## Auto dependencies in an omitted optional group resolve in declaration order
- where: packages/labkit/src/config/autoConfig.ts:154 (demand)
- scenario: A resolver reads `config.grid?.gap ?? 0` with an omitted optional `grid` and an auto `grid.gap` whose resolver returns 8. If the reader is declared first it gets 0, because the missing group never gets a demand view. Declaring the gap first gives 8.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested demand depends on group presence
- confidence: sure

## Writes can mark a manual-only leaf as auto
- where: packages/labkit/src/config/autoConfig.ts:210 (applyConfigWrite)
- scenario: Writing AUTO to a regular numeric leaf via the config writer retains its stored value but adds its path to the unpinned set. The resolver explicitly ignores that mark because prefCanAuto is false. A manual-only leaf should stay pinned.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: write checks leaf existence alone
- confidence: sure

## Config writes recurse forever on a cyclic record
- where: packages/labkit/src/config/autoConfig.ts:226 (withoutAuto)
- scenario: An instrument declares an `f.value` with a plain record whose child points back to itself. Builder defaults explicitly copy circular records. Writing that value through the config writer overflows the stack while scanning for sentinels, even when there are none.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive walk has no cycle tracking
- confidence: sure

## A delayed report can overwrite the next auto stretch's report
- where: packages/labkit/src/config/autoReports.ts:66 (useAutoReports)
- scenario: An instrument starts async work while spacing is auto. The user pins spacing and turns auto back on, and the new computation reports 12. When the first computation finishes and reports 8, the same callback stamps it with the current epoch and the trial records 8. The old stretch's report should expire when spacing is pinned.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: epoch captured at delivery
- confidence: sure

## Action rows accept an initial auto setting that can never take effect
- where: packages/labkit/src/config/baseNode.ts:186 (BaseNode.initial)
- scenario: `f.action(...).initial(AUTO)` typechecks and produces an auto annotation, but prefStartsAuto excludes valueless action leaves. The initial declaration can never take effect. The same inherited auto surface is exposed on labels, aliases and separators.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/compound.ts
- size: design
- cause: value-only options inherited by valueless nodes
- confidence: sure

## Enum relabeling can remove a value from the declared config type
- where: packages/labkit/src/config/builder.ts:135 (EnumNode.labels)
- scenario: `f.enum('fast', ['fast', 'accurate']).labels([{value: 'fast', label: 'Fast'}])` replaces the list, hiding Accurate despite the relabeling contract. The method also accepts new values outside the inferred union, so an option entered through the panel can disagree with the instrument's config type.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: untyped replacement of enum choices
- confidence: sure

## Schema defaults omit properties required by the inferred type
- where: packages/labkit/src/config/builder.ts:255 (shapeDefaults)
- scenario: A schema containing an action returns defaults without the action key, while InferConfig requires that key with type undefined. A caller checking `Object.hasOwn(defaults, 'reset')` sees false despite the required property. The inferred shape should omit valueless entries.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/types.ts
- size: design
- cause: inference includes valueless nodes
- confidence: sure

## Files read

packages/labkit/src/config/asker.ts
packages/labkit/src/config/auto.ts
packages/labkit/src/config/autoConfig.ts
packages/labkit/src/config/autoReports.ts
packages/labkit/src/config/baseNode.ts
packages/labkit/src/config/boundAction.ts
packages/labkit/src/config/builder.ts

<!-- done: 7 findings, files read: 7 -->
