## An empty root key addresses the entire config
- where: packages/labkit/src/config/resolve.ts:112 (resolveShape)
- scenario: Resolve `f.schema({ '': f.number(1) })`. The schema accepts the leaf, but its path is the whole-config sentinel, so reading the row returns the config object and writing the row can replace the entire config with a number. Reject the empty key when resolving the shape.
- evidence: read
- severity: medium
- size: line
- cause: reserved empty path accepted as a key
- confidence: sure

## A rule that supplies a list item by path can recurse until the stack overflows
- where: packages/labkit/src/config/rules.ts:72 (applyRules)
- scenario: A lab rule for an `f.value([1, 2])` at `levels` returns a list patch with a number item whenever `ctx.path === 'levels'`. Applying that item patch runs the rule again at `levels`. The number item seed has no `item` property, so the same rule adds the same item at every level until resolution throws a stack overflow.
- evidence: read
- severity: medium
- size: function
- cause: rule-generated item re-enters its supplying rule at the same path
- confidence: sure

## A number field inside an object keeps its dynamic bound in config coordinates
- where: packages/labkit/src/config/railAddresses.ts:67 (railLeaf)
- scenario: Put a root setting `limit` in section Limits and give a number field inside an object a bound that reads `limit`. The rail value is at `limits.limit`, but addressRail visits the object as a terminal leaf and never wraps its field's bound. The number field reads the missing original path from the rail values.
- evidence: read
- severity: medium
- size: function
- cause: address rewriting stops at compound leaves
- confidence: sure

## A rail tree drops the schema's admitted selectors
- where: packages/labkit/src/config/sectionTree.ts:239 (sectionTree)
- scenario: Convert a schema with `.admits('document')` and a setting scoped with `.per('document')` to a rail tree. Its scope still names document, but checkPrefScopes on the resulting group reports it as unadmitted. Preserve the resolved root's admits metadata when constructing the rail root.
- evidence: read
- severity: medium
- size: line
- cause: root reconstruction drops scope metadata
- confidence: sure

## A nested split in a declared override keeps the old selector path
- where: packages/labkit/src/config/railAddresses.ts:67 (railLeaf)
- scenario: Declare scopes for `mode` and `density`, with the mode override for dark itself a split on `density`, as in the prefs scope-spec tests. Put both selectors in View. The outer scope declarations use rail paths, but the override still carries `$by: 'density'`, so reading dark mode through the rail cannot select its density-specific value at `view.density`.
- evidence: read
- severity: medium
- size: function
- cause: scope translation copies override payloads unchanged
- confidence: sure

## Files read

packages/labkit/src/config/params.fixtures.ts
packages/labkit/src/config/params.ts
packages/labkit/src/config/path.ts
packages/labkit/src/config/railAddresses.ts
packages/labkit/src/config/railConditions.ts
packages/labkit/src/config/resolve.ts
packages/labkit/src/config/rules.ts
packages/labkit/src/config/sectionTree.ts

<!-- done: 5 findings, files read: 8 -->
