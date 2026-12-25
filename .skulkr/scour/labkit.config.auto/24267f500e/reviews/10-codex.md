## Auto resolution exposes inherited values for absent settings
- where: packages/labkit/src/config/autoConfig.ts:154 (demand)
- scenario: Declare a numeric setting named `constructor` with `.auto().initial(AUTO)` and have another auto resolver use `c.constructor === undefined` to select its fallback. Dropping the stored constructor reveals Object.prototype.constructor through the proxy, so the resolver bypasses its fallback even though the setting has no resolved value. The proxy's `in` trap also reports the missing setting present.
- evidence: read
- severity: low
- fix:
- size: line
- cause: prototype-aware reads on a config path
- confidence: sure

## A cyclic record write overflows before it reaches the store
- where: packages/labkit/src/config/autoConfig.ts:226 (withoutAuto)
- scenario: Give a custom config control a self-referential plain record as its value and write that value back with setConfig. Config defaults explicitly support cycles through copyTree, but scanning the write for AUTO descends into the same object indefinitely and throws a stack overflow.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unguarded recursive sentinel scan
- confidence: sure

## Enum relabeling can introduce values outside the inferred config type
- where: packages/labkit/src/config/builder.ts:135 (EnumNode.labels)
- scenario: Call `f.enum('fast', ['fast', 'accurate']).labels([{value: 'slow', label: 'Slow'}])`. The call typechecks and replaces the available options with Slow while the config type stays `'fast' | 'accurate'`. The row can offer a value that typed instrument code cannot handle, and the declared default is absent from the choices.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unrestricted replacement of enum options
- confidence: sure

## Auto dependency cycles through an existence check depend on declaration order
- where: packages/labkit/src/config/autoConfig.ts:129 (demand)
- scenario: Make auto setting a resolve to `'b' in c ? 1 : 0` and auto setting b resolve to `(c.a as number) + 1`. With a declared first, its existence check forces b and b's read of a throws a cycle error. With b declared first, the same existence check skips the in-flight b and resolves both settings successfully. Reordering the schema should preserve the resolution outcome.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: existence checks skip in-flight dependencies
- confidence: sure

## An omitted group hides auto dependencies from earlier resolvers
- where: packages/labkit/src/config/autoConfig.ts:139 (demand)
- scenario: Resolve a partial stored config without grid, with both gap and grid.size marked auto. Let gap use `(c.grid as {size: number} | undefined)?.size ?? 5` and grid.size resolve to 20. When gap is declared first it returns 5 because the proxy only wraps existing groups. The final config has grid.size 20, and declaring grid first makes gap return 20.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: demand views require an existing group record
- confidence: sure

## Replacing an answer source can leave the asked schema cached
- where: packages/labkit/src/config/asker.ts:57 (useAskedSchema)
- scenario: Replace a trial's AnswerSource with a new source whose revision counter also starts at zero while keeping the schema and trial ID stable. If the schema's callbacks read the replaced external answers, the resolver and predicate caches keyed by the asked schema still see the old identity, so the old answers survive until the new source changes version.
- evidence: read
- severity: low
- fix:
- size: line
- cause: source identity omitted from memo dependencies
- confidence: likely

## Pinned auto reports retain their payloads
- where: packages/labkit/src/config/autoReports.ts:66 (useAutoReports)
- scenario: An instrument reports a computed custom object as an effect or callback while the user has the path pinned. The public reportAuto contract says the report is ignored, but the hook stores the object and rerenders. Pinning after a real report also leaves the previous payload retained for the life of the trial unless another report replaces or withdraws it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: filtering only the published report map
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
