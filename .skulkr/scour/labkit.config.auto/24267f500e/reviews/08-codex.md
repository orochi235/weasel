## A resolver misses nested auto values when their group is absent from stored config
- where: packages/labkit/src/config/autoConfig.ts:140 (demand)
- scenario: Add a new auto group grid.size to a schema while loading an older stored config with no grid. An earlier auto resolver reading grid?.size falls back, even though grid.size resolves to a value later in the same pass. Reversing the declarations makes the read succeed.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/autoConfig.ts
- size: function
- cause: the group view requires a materialized parent before it can force descendants
- confidence: sure

## Writing a field of an auto object leaves the object unpinned and hides the edit
- where: packages/labkit/src/config/autoConfig.ts:213 (applyConfigWrite)
- scenario: Use the auto object at from ControlPanel.autoObject.test.tsx, whose resolver yields {x: 8, y: 9}. An action writes setConfig('at.x', 12). The raw field changes, but the auto path 'at' survives the filter because it is an ancestor of 'at.x'. The next instrument read replaces the whole object and still sees x = 8. A manual field edit should survive resolution of its containing setting.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/autoConfig.ts
- size: function
- cause: pinning considers descendants of a write only
- confidence: sure

## Pinning an auto path retains the last reported value in memory
- where: packages/labkit/src/config/autoReports.ts:65 (useAutoReports)
- scenario: An instrument reports an automatically derived collection, then the user pins the setting and the instrument stops reporting it. The report disappears from the returned map, but held continues to retain the collection until another report or explicit withdrawal arrives for that path, or the trial unmounts. Ending the report on pin should release its value.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/autoReports.ts
- size: function
- cause: epoch invalidation filters the output without retiring held reports
- confidence: sure

## Relabeling an enum can expose choices excluded by its inferred config type
- where: packages/labkit/src/config/builder.ts:135 (EnumNode.labels)
- scenario: Call f.enum('fast', ['fast', 'accurate']).labels([{value: 'fast', label: 'Fast'}, {value: 'balanced', label: 'Balanced'}]). The panel gets the replacement option list and can write 'balanced', while the instrument still receives a config typed as 'fast' | 'accurate'. Relabeling should preserve the declared choice values or change the inferred type.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/builder.ts
- size: design
- cause: labels accepts unrestricted string values and replaces the list
- confidence: sure

## Schema defaults claim presentation-only keys that are absent at runtime
- where: packages/labkit/src/config/builder.ts:350 (f.schema)
- scenario: Build f.schema({ count: f.number(3), reset: f.action(() => {}) }). The type of defaults() requires reset with value undefined, so a caller relying on that required key can expect Object.hasOwn(defaults(), 'reset') to report true. shapeDefaults skips the action, as the builder test confirms. Inferred config should omit nodes that hold no value.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/types.ts
- size: design
- cause: the inferred shape maps every schema key while defaults skips presentation-only nodes
- confidence: sure

## A blank schema key collides with the whole-config write path
- where: packages/labkit/src/config/builder.ts:349 (f.schema)
- scenario: Build a schema from a user-defined setting name which is blank, so the shape is { '': f.number(3) }. defaults() creates an own empty-string property and schema resolution accepts it, but the panel's path for that leaf is ''. Editing the setting replaces the entire config with a number because '' addresses the root. The builder should reject a blank key just as schema resolution rejects keys containing dots.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/resolve.ts
- size: line
- cause: empty key shares the reserved root path
- confidence: sure

## Files read

packages/labkit/src/config/asker.ts
packages/labkit/src/config/auto.ts
packages/labkit/src/config/autoConfig.ts
packages/labkit/src/config/autoReports.ts
packages/labkit/src/config/baseNode.ts
packages/labkit/src/config/boundAction.ts
packages/labkit/src/config/builder.ts

<!-- done: 6 findings, files read: 7 -->
