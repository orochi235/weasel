## Names starting with Arabic-Indic digits generate keys the editor rejects
- where: packages/prefs/src/edit/schemaKeys.ts:43 (undigit)
- scenario: Generate a key from the Arabic label `٢ ألوان`. The name tokenizer accepts the leading digit, but the ASCII-only digit check fails to prefix it, so the generated key fails the identifier check. The same problem affects copying a code-authored leaf whose key starts with that digit.
- evidence: read
- severity: medium
- size: line
- cause: mismatched Unicode character classes
- confidence: sure

## Moved group-relative conditions can start reading a different setting
- where: packages/prefs/src/edit/valuePaths.ts:266 (rebaseValuePaths)
- scenario: Groups `display` and `print` both have an `enabled` setting. Move a different row with `showIf: { from: 'group', path: 'enabled', is: true }` from display to print. The old target resolves to `display.enabled`, but because it is outside the destination group the code falls back to the original relative test. The row now reads `print.enabled` instead of following its existing target through the move.
- evidence: read
- severity: medium
- size: function
- cause: relative-path fallback leaves the test bound to the new group
- confidence: sure

## A section move conflates different settings that share a leaf declaration
- where: packages/prefs/src/edit/valuePaths.ts:71 (valueMoves)
- scenario: Put the same reusable number leaf object under keys `width` and `height` of a property section. Move the section under an object with an existing `height` field so the moved height gets a numbered key. A root-relative condition on the moved height gets rebased to the moved width, since both original leaves match the first destination for their shared object.
- evidence: read
- severity: medium
- size: function
- cause: one destination per object identity
- confidence: sure

## Diffing an empty-string child key uses root ordering for that child
- where: packages/prefs/src/edit/schemaExport.ts:272 (diffSchemas)
- scenario: Open a code-authored preference schema with an empty-string group key, then reorder that group's children without reordering the root. Tree lookup supports this key and flatten includes it, but diffSchemas looks up the root for both comparisons and misses the child's reorder.
- evidence: read
- severity: low
- size: design
- cause: empty string denotes both root and an actual row
- confidence: sure

## Taking a submission treats escaped preference data as a code origin
- where: packages/prefs/src/edit/sent.ts:33 (originsTaken), packages/prefs/src/edit/sent.ts:46 (withOrigins)
- scenario: An object-valued preference has a literal `$from` member with value `'left'`. After submission the upstream source changes that member to `'right'`, while another object-valued preference is edited locally to hold `$from: 'left'`. Although draft packing escapes both dictionaries with `$data`, submission reconciliation descends into the escaped fields and rewrites the local member to `'right'`.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: marker traversal ignores escaped data dictionaries
- confidence: sure

## A valid drop preview can throw when a moved numeric key is disambiguated
- where: packages/prefs/src/edit/schemaEdit.ts:127 (moveNodes), packages/prefs/src/edit/schemaEdit.ts:174 (shiftNodes)
- scenario: A code-authored source group has a setting keyed `"2"`, and the destination group's keys in order are `"2"`, `"3"`, and `label`. Drag the source setting between the two numeric rows. The editor's preview accepts the raw order `2, 2, 3, label`, but shiftNodes claims `"22"` and throws for the actual order `2, 22, 3, label`. Drop validation should evaluate the keys the move will actually place.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/moveRules.ts
- size: function
- cause: drop validation checks keys before resolving collisions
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
