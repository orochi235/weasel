## Renaming a child can hide a simultaneous reorder in the schema diff
- where: packages/prefs/src/edit/schemaExport.ts:277 (diffSchemas)
- scenario: A group starts with children a and b. Rename a to c and move c after b. The diff pairs a with c and emits a move, but compares only the shared key b for ordering and omits the group's reorder. The same move line is emitted if c stays first.
- evidence: read
- severity: medium
- size: function
- cause: reorder compares raw keys instead of paired children
- confidence: sure

## Moving a section can redirect references to the wrong field when two fields share a definition
- where: packages/prefs/src/edit/valuePaths.ts:77 (valueMoves)
- scenario: Use one number leaf definition for both x and y in a section and move that section from object a to object b. Both old fields map to b.x because the destination map retains only the first path for the shared object. A condition or field selector reading a.y follows b.x instead of b.y.
- evidence: read
- severity: medium
- size: function
- cause: object identity is assumed unique across section members
- confidence: sure

## Moving a section can introduce overlapping stored paths inside an object
- where: packages/prefs/src/edit/schemaKeys.ts:106 (claimTopSectionKey)
- scenario: An object contains a number field x and a subsection dest. Move a section named x containing a field keyed x.y into dest. The heading x is allowed there, but claiming it overwrites the real field x in leafKeys. The subsequent member check accepts x.y even though it is inside the number field's value.
- evidence: read
- severity: medium
- size: function
- cause: a heading replaces a value claim in a non-panel scope
- confidence: sure

## Renaming a layout list field leaves its sibling's item condition on the old key
- where: packages/prefs/src/edit/valuePaths.ts:296 (rebaseLayoutConditions)
- scenario: In a layout, give a list entry an object with a boolean enabled and another field visible when enabled is true using from: 'item'. Rename enabled to active. The layout edit computes the wildcard value move but skips item conditions, so visibility still reads the missing enabled field.
- evidence: read
- severity: medium
- size: function
- cause: layout rebasing bypasses item-relative paths
- confidence: sure

## A name beginning with an Arabic-Indic digit generates a key the editor rejects
- where: packages/prefs/src/edit/schemaKeys.ts:44 (undigit)
- scenario: Enter the name '٢ ألوان' in Add Node. keyFromName accepts the leading Arabic-Indic decimal digit, but undigit leaves it in place because its regex recognizes only ASCII digits. The generated key fails the editor's identifier check, requiring a manual key for a name that should generate one automatically.
- evidence: read
- severity: low
- size: line
- cause: digit normalization and validation use different character classes
- confidence: sure

## A settings group with a hyphenated child key cannot be dropped into a layout
- where: packages/prefs/src/edit/settingAliases.ts:36 (aliasesTo)
- scenario: Drag a dialog group containing the setting line-width into a layout. The generated heading contains an alias under line-width because layoutKey only replaces dots. The drop path calls addNode, whose recursive member validation rejects the hyphen. The alias should take a valid layout key while its target keeps the original key.
- evidence: read
- severity: medium
- size: function
- cause: generated alias keys are not normalized to identifiers
- confidence: sure

## Files read

packages/prefs/src/edit/oneAsset.ts
packages/prefs/src/edit/registeredActionAttrs.ts
packages/prefs/src/edit/schemaCodec.ts
packages/prefs/src/edit/schemaCopy.ts
packages/prefs/src/edit/schemaEdit.ts
packages/prefs/src/edit/schemaExport.ts
packages/prefs/src/edit/schemaKeys.ts
packages/prefs/src/edit/schemaTree.ts
packages/prefs/src/edit/sent.ts
packages/prefs/src/edit/settingAliases.ts
packages/prefs/src/edit/swaps.ts
packages/prefs/src/edit/types.ts
packages/prefs/src/edit/unplaced.ts
packages/prefs/src/edit/valuePaths.ts

<!-- done: 6 findings, files read: 14 -->
