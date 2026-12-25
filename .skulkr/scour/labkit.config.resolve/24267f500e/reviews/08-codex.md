## Rail bounds lose values held by hidden controls
- where: packages/labkit/src/config/railAddresses.ts:86 (railLeaf)
- scenario: Extend the dynamic floor example in sectionTree.addresses.test.ts by hiding floor while leaving span visible. The rail omits floor from its values, then asks its form reader for the original path. The bound receives undefined instead of the configured floor of 30.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/sectionTree.ts
- size: function
- cause: bound evaluation reads the pruned rail values
- confidence: sure

## Bounds on compound fields retain the old config paths
- where: packages/labkit/src/config/railAddresses.ts:110 (addressRail)
- scenario: Place the number with minAt from sectionTree.addresses.test.ts inside an object and leave its floor control in the Dims section. The rail changes floor to dims.floor but does not visit the object's numeric field. That field still asks for floor when given a rail reader, so it loses the minimum.
- evidence: read
- severity: medium
- size: function
- cause: address rewriting stops at the outer leaf
- confidence: sure

## Rail loses root-only enable conditions that distinguish list entry variants
- where: packages/labkit/src/config/railConditions.ts:63 (settled)
- scenario: Use the union list item from prefs-schema/src/status.union.test.ts, where a root lock disables angle in linear and the radial variant has an ungated angle. The schema pass deliberately leaves the shared angle path unmarked because the variants disagree. The rail strips the linear angle's root-only condition, so the entry pass also leaves it enabled. A locked linear entry should disable angle while a radial one stays editable.
- evidence: read
- severity: medium
- size: function
- cause: per-entry variant conditions are treated as already applied
- confidence: sure

## Union variant gates still read the original paths in the rail
- where: packages/labkit/src/config/railConditions.ts:109 (settleInside)
- scenario: Take the conditioned variant example in prefs-schema/src/status.union.test.ts, put editing under an Editing section, and select the radial variant while editing is true. The rail rewrites the children but preserves the variant's own showIf on editing. The form applies that gate again, where editing is a group and the flag is at editing.editing. For a gate testing is: true, the radius disappears despite the enabled editing flag.
- evidence: read
- severity: medium
- size: function
- cause: variant annotations bypass condition settlement
- confidence: sure

## A path-based list item rule can recurse until schema resolution throws
- where: packages/labkit/src/config/rules.ts:83 (applyRules)
- scenario: A consumer rule returns a numeric item descriptor with a step whenever ctx.path is levels, where levels is f.value([1, 2]). Resolution applies the same rule to the descriptor at path levels before storing it. The rule returns another item at each level and the stack overflows. The item descriptor should be applied once to the list.
- evidence: read
- severity: medium
- size: function
- cause: list and item share the path during recursive rule application
- confidence: sure

## A root setting with an empty key resolves to an unusable row
- where: packages/labkit/src/config/resolve.ts:119 (resolveShape)
- scenario: Build a schema from a named set of settings whose generated key is blank. Resolution accepts the setting while rejecting dotted keys for the same path-addressing reason. Reading the row at its empty path returns the entire config, and writing there replaces the entire config. Resolution should reject a key that collides with the whole-config path.
- evidence: read
- severity: low
- size: line
- cause: the empty path is reserved but the empty key is accepted
- confidence: sure

## Rail drops external selector admissions
- where: packages/labkit/src/config/sectionTree.ts:239 (sectionTree)
- scenario: Resolve a schema that declares .admits('document') and a scoped row using .per('document'). The rail retains the row's scope and selector path but builds a root without admits. Checking the resulting rail schema with prefs split validation reports the external selector as undeclared, although the original schema admits it.
- evidence: read
- severity: low
- size: line
- cause: the synthetic root copies only the name and children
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

<!-- done: 7 findings, files read: 8 -->
