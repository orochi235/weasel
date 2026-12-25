## An empty root key resolves to the whole-config address
- where: packages/labkit/src/config/resolve.ts:119 (resolveShape)
- scenario: An author uses a dictionary of controls containing an empty key, such as f.schema({ '': f.number(1) }). Resolution accepts it even though configValueAt(config, '') reads the entire tree and withConfigValueAt(config, '', value) replaces it. Reject the key during resolution as with a dotted key.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/compound.ts
- size: line
- cause: reserved empty path segment accepted
- confidence: sure

## Inferring list items from a path rule can recurse indefinitely
- where: packages/labkit/src/config/rules.ts:84 (applyRules)
- scenario: A consumer gives an f.value([]) at points a rule returning a number item whenever ctx.path is 'points'. While applying that rule's patch, ruledItem invokes the chain with the same path and a fresh leaf without an item. The rule returns the same patch again and resolution overflows the stack. A rule that describes the list's item should resolve that item once.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/compound.ts
- size: design
- cause: synthesized items reuse the parent rule address during recursive application
- confidence: sure

## A union variant can still read original config paths on the rail
- where: packages/labkit/src/config/railConditions.ts:109 (settleInside)
- scenario: Put a union inside a list entry and give a variant an enable condition combining an entry flag and a root toggle. Place the toggle in a section so its rail path changes. The schema pass defers the combined test, and settleInside settles the variant's fields but copies the variant's own condition intact. The entry pass reads the toggle at its original path and can disable the variant while both flags are on.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: conditions on variant wrappers bypass settlement
- confidence: sure

## A number field's dynamic bound still uses config paths after rail renesting
- where: packages/labkit/src/config/railAddresses.ts:67 (railLeaf)
- scenario: Put a number field in an object and give it a dynamic maximum that reads a top-level limit placed in a named section. addressRail visits the object as one leaf, so its field keeps the original callback. The form's bound reader receives the original limit path instead of the section-qualified path and cannot see the updated maximum.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: address translation stops at compound leaves
- confidence: sure

## Renesting the rail drops admitted selectors from its schema
- where: packages/labkit/src/config/sectionTree.ts:239 (sectionTree)
- scenario: Resolve a schema with an admitted document selector and a number split by document, then use sectionTree's group as a prefs schema. The leaf still names document in its scopes, but the rebuilt root omits admits. Prefs scope validation reports the documented external selector as missing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: root rebuilt without admits
- confidence: sure

## A visible alias loses a target hidden from the rail
- where: packages/labkit/src/config/sectionTree.ts:230 (sectionTree)
- scenario: Declare a number with .hidden() and an f.alias pointing to it in a visible section. Labkit's row visibility allows the alias, but sectionTree removes the target from its schema and values. The alias keeps the original target path because railPathMap has no mapping for it, so a PrefsForm using the returned tree cannot resolve the target.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/railAddresses.ts
- size: design
- cause: rail projection removes alias targets needed for lookup
- confidence: sure

## Hydrating a split object destroys the split envelope
- where: packages/labkit/src/config/path.ts:154 (fillsWithin)
- scenario: Store a scope value for an f.object({ width: f.number(2) }) declared with .per('mode'). On hydration, the scope envelope is a plain object, so the fill treats it as an ordinary object value and adds width at the envelope's top level. isPrefScope requires exactly its envelope keys, so the result no longer reads as a split and loses the user's per-mode selection. Default filling needs to preserve the envelope and apply object-field defaults within the held values.
- evidence: read
- severity: high
- fix:
- size: function
- cause: plain-record test conflates split envelopes with object values
- confidence: sure

## Variant-specific disabled fields re-enable when changing variants in a draft
- where: packages/labkit/src/config/railConditions.ts:65 (settled)
- scenario: Open a union editor with variant A selected and a root lock on. Variant B has a field enabled only while the lock is off. ConfigVerdict marks only the currently selected variant's disabled fields, then strips the lock condition from variant B's field too. Switching the draft to B exposes an editable field even though the lock is still on.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: variant-dependent enablement flattened into marks for the committed variant
- confidence: likely

## A synthetic rail path can capture an admitted selector
- where: packages/labkit/src/config/sectionTree.ts:195 (sectionTree)
- scenario: Admit an external selector at view.mode, put an unrelated top-level mode enum in the View section, and split a number by view.mode. The section slug places the unrelated enum at view.mode. Forward mapping leaves the external selector name there, so it now names the local enum. The reverse mapping also converts view.mode to mode on write, changing which selector the persisted value uses.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/railAddresses.ts
- size: design
- cause: generated addresses overlap reserved external paths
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

<!-- done: 9 findings, files read: 8 -->
