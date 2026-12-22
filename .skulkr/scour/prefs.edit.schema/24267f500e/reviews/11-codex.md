## Generated keys can start with a localized digit and be rejected
- where: packages/prefs/src/edit/schemaKeys.ts:43 (undigit)
- scenario: Enter the Arabic name `٢ خيارات` for a preference → keyFromName retains the Arabic-Indic digit but undigit only recognizes ASCII digits, so the automatically generated key starts with a digit that keyProblem rejects.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ASCII digit check after Unicode tokenization
- confidence: sure

## A reorder can disappear from the diff when one of the reordered nodes is renamed
- where: packages/prefs/src/edit/schemaExport.ts:277 (diffSchemas)
- scenario: Start with sibling settings `width, height`, rename `width` to `lineWidth`, and move it after `height` → the diff reports the rename but no reorder. The same diff results for `lineWidth, height`, even though both original settings survived and swapped order in only one case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder detection compares raw keys instead of matched nodes
- confidence: sure

## Renaming a union discriminator to or from a dotted path invalidates its default
- where: packages/prefs/src/edit/schemaEdit.ts:102 (setAttribute)
- scenario: Edit a union whose tag is `type` and whose default is `{ type: 'linear', angle: 90 }`, setting its tag to `paint.type` → the default becomes `{ 'paint.type': 'linear', angle: 90 }`. The runtime looks for `default.paint.type` and cannot identify the default variant. In the reverse direction, the guard looking for an own key named `paint.type` skips migration entirely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: discriminator migration treats dotted paths as literal keys
- confidence: sure

## Renaming a section can redirect references between members that share a leaf object
- where: packages/prefs/src/edit/valuePaths.ts:76 (valueMoves)
- scenario: Put the same reusable number leaf object under `width` and `height` in a section, and add an alias to `height` elsewhere in the panel. Rename the section → the alias switches to `width` although both value keys are unchanged. The identity map records only the first destination for the shared object and emits a spurious `height → width` move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: member identity matching collapses repeated references
- confidence: sure

## Move preflight rejects an order that the collision resolver can represent
- where: packages/prefs/src/edit/schemaEdit.ts:126 (moveNodes)
- scenario: Open a host schema with numeric keys. Move a setting keyed `1` from one group to the end of another group whose children are keyed `1, 2` → moveProblem rejects the provisional order `1, 2, 1`. The actual insertion would allocate `12` for the incoming setting and preserve the requested order `1, 2, 12`.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/moveRules.ts, packages/prefs-editor/src/PrefSchemaEditor/treeDropRules.ts
- size: design
- cause: order validation runs on pre-collision keys
- confidence: sure

## Taking a submission can attach a copied callback to the original action
- where: packages/prefs/src/edit/sent.ts:39 (originsTaken)
- scenario: Copy an action with an inline callback and place the copy before the original, then submit. Both submitted callbacks point to the original source slot. While waiting, move the original. If the host takes the submission with a different callback for the copy, originsTaken maps the shared old origin to the copy's new slot because it encounters that slot first. Reopening the moved original then restores the copy's callback from that slot.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: first occurrence wins when one submitted origin splits into distinct source slots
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
