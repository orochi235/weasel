## Builders accept a clearable leaf as options and return a contradictory leaf
- where: packages/prefs-schema/src/build.ts:19 (leaf)
- scenario: Reuse a clearable enum schema leaf as the options argument to pref.enum, with a new default of 'light' and choices 'light' and 'dark'. The generic options constraint accepts the wider leaf because it has compatible base fields. Object.assign copies clearable: true and then installs the new default, so the result can be cleared despite the return type declaring clearable?: false. The builder should enforce the non-clearable variant it returns or reject these options.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: copying variant fields from structurally wider options
- confidence: sure

## Group resolution rewrites custom renderer data named activeIf
- where: packages/prefs-schema/src/groupConditions.ts:41 (resolveNode)
- scenario: A plugin defines a custom leaf with an activeIf payload of { from: 'group', path: 'on' } and interprets it relative to its own group. Mount the leaf under view and resolve the schema. The resolver changes the payload to { path: 'view.on' }, even though the schema defines activeIf only for actions. The custom renderer should receive its own payload unchanged.
- evidence: read
- severity: low
- fix:
- size: line
- cause: action-only field rewritten for every node
- confidence: sure

## Nesting a dotted write into a list turns the list into an object
- where: packages/prefs-schema/src/helpers.ts:295 (writeAt)
- scenario: Build a tree from a saved list plus a dotted edit, using nestPrefValues({ rows: ['first', 'second'], 'rows.1': 'edited' }). The documented copy-on-write branch copies the list with object spread and produces { rows: { 0: 'first', 1: 'edited' } }. A list pref can no longer read rows as a list. The resulting branch should be an array with its second entry edited, and the input array should retain both original entries.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: record spread used to copy array branches
- confidence: sure

## Flattening includes stale values at paths that no longer hold values
- where: packages/prefs-schema/src/helpers.ts:316 (flattenPrefValues)
- scenario: Change a schema's quick.grid boolean into an alias of view.grid and flatten the previously held tree with quick.grid still set to true. The old value is emitted as a per-leaf record for quick.grid, although an alias has no value path. Flattening should only emit the current schema's value-bearing leaves.
- evidence: read
- severity: low
- fix:
- size: line
- cause: all leaves enumerated without checking whether they hold values
- confidence: sure

## Files read

packages/prefs-schema/src/action.ts
packages/prefs-schema/src/alias.ts
packages/prefs-schema/src/bounds.ts
packages/prefs-schema/src/build.ts
packages/prefs-schema/src/condition.ts
packages/prefs-schema/src/condition.typetest.ts
packages/prefs-schema/src/groupConditions.ts
packages/prefs-schema/src/groupConditions.typetest.ts
packages/prefs-schema/src/groups.ts
packages/prefs-schema/src/helpers.ts

<!-- done: 4 findings, files read: 10 -->
