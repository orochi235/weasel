## An empty root key is accepted but addresses the entire config
- where: packages/labkit/src/config/resolve.ts:119 (resolveShape)
- scenario: Resolve a schema with a computed key supplied by a form author, where the key is the empty string and its node is f.number(1). Resolution only rejects dots, so it creates a row at the empty path. Reading that path returns the whole config and writing it replaces the whole config with the number. The schema must reject a key reserved for the root.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing empty segment validation
- confidence: sure

## Rule-supplied item processing can recurse indefinitely on a path-based rule
- where: packages/labkit/src/config/rules.ts:100 (ruledItem)
- scenario: Register a rule that returns a list item schema for the documented rule context path "tags", and resolve a list at tags without an explicit item. Before storing the returned item, applyRules calls the same rule on the item with the same path and a fresh accumulator. The rule returns the same item again, repeating until the stack overflows instead of resolving the list.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: item resolution re-enters its originating rule with the same path
- confidence: sure

## A conditional field in a list union can become editable in the rail
- where: packages/labkit/src/config/railConditions.ts:65 (settled)
- scenario: A list contains union entries with variants A and B, both with a field named amount. A's amount has enableIf reading a root flag that is off, while B's amount is unconditional. The schema pass cannot tell which variant a list entry holds and only records disabled paths shared by all variants that have the field. A's amount therefore needs its condition for the entry pass, which explicitly checks all conditions inside the held variant. The rail strips the root-only condition before that pass, so amount is editable on A entries.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stripping conditions whose result was not materialized in the schema pass
- confidence: sure

## Bounds on compound fields still read config paths after sectioning
- where: packages/labkit/src/config/railAddresses.ts:105 (addressRail)
- scenario: Use the object-field minAt pattern in ControlPanel.boundAt.test.tsx, with width reading floor, and place floor in a Limits section. The rail holds floor at limits.floor and only wraps bounds on top-level leaves and group children. Width's minAt still reads floor, so the minimum disappears when the object is edited in the rail.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: address translation stops at the outer compound leaf
- confidence: sure

## A bound loses its dependency when the dependency has no rail row
- where: packages/labkit/src/config/railAddresses.ts:84 (railLeaf)
- scenario: A width control's minAt reads the config's floor setting. Floor is marked hidden or temporarily fails showIf, but its stored value is still 30. The rail prunes floor from both its schema and values, and the bound wrapper falls back to asking its rail reader for floor. The reader has no value there, so width can lose its minimum while the same config still supplies 30 to ControlPanel.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/sectionTree.ts
- size: function
- cause: unmapped reads fall back to the projected tree
- confidence: sure

## Rail conversion drops the schema's admitted selectors
- where: packages/labkit/src/config/sectionTree.ts:239 (sectionTree)
- scenario: Resolve a schema that admits an external document selector and scopes a control by it. The rail preserves the control's selector reference but rebuilds the root with only name and children, so a schema check of the returned rail group sees an undeclared selector. The external selector must remain admitted after the conversion.
- evidence: read
- severity: low
- fix:
- size: line
- cause: root metadata discarded when rebuilding the group
- confidence: sure

## Filling defaults corrupts a stored scoped object
- where: packages/labkit/src/config/path.ts:150 (fillsWithin)
- scenario: Save an object preference scoped by an enum, with a per-option width override. On hydration the stored value is a plain scope record with $by and $in, while the schema default is the plain object with width. The fill copies width alongside the scope keys. isPrefScope requires the exact envelope keys, so subsequent reads no longer recognize the split and stop selecting the saved overrides.
- evidence: read
- severity: high
- fix:
- size: function
- cause: treating a scope envelope as the object it holds
- confidence: sure

## An alias loses its target when the target is hidden from the rail
- where: packages/labkit/src/config/sectionTree.ts:228 (sectionTree)
- scenario: Declare grid as a hidden boolean and show an alias of grid in Shortcuts. Labkit's visibility lookup deliberately includes hidden alias targets, so the alias survives. The rail removes grid from its own schema and values, then leaves the alias's target at grid. PrefsForm resolves aliases through the supplied schema when no over is passed, so the alias has no target to draw or edit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/railAddresses.ts
- size: design
- cause: pruning target metadata together with its visible row
- confidence: sure

## A rail section can take the path of an admitted selector
- where: packages/labkit/src/config/sectionTree.ts:196 (sectionTree)
- scenario: Admit the external selector document.mode, and put an unrelated enum named mode in a root section called Document. The rail places that enum at document.mode, leaving the external selector spelling as document.mode too. A scope on that selector now reads the unrelated enum, and configValueFor maps a written scope's selector to mode, changing the stored selector.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic section paths can collide with untranslated paths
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
