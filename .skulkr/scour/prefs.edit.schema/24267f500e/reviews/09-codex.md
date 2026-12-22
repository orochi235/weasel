## Labels beginning with Arabic-Indic digits generate invalid keys
- where: packages/prefs/src/edit/schemaKeys.ts:43 (undigit)
- scenario: Generate a key from the label '٢ خيارات'. keyFromName accepts the Arabic-Indic decimal digit as part of the first word, but undigit only recognizes ASCII digits. The suggested key begins with '٢' and keyProblem rejects it. Prefixing the digit would make it a legal identifier.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaKeys.ts
- size: line
- cause: ASCII-only leading digit check
- confidence: sure

## Moving a section into an object renames a member that could keep its key
- where: packages/prefs/src/edit/schemaKeys.ts:106 (claimTopSectionKey)
- scenario: Move a section keyed 'appearance' with a value member also keyed 'appearance' from one open object to another empty open object. The source shape is valid because the heading contributes no value path. shiftNodes claims the top heading in leafKeys before processing members, so the member becomes 'appearance2' even though addNode accepts the original section and member keys in the destination.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaKeys.ts, packages/prefs/src/edit/schemaEdit.ts
- size: function
- cause: heading reserved in non-panel leaf scope
- confidence: sure

## Moving a conditional row across groups silently changes its controlling setting
- where: packages/prefs/src/edit/valuePaths.ts:265 (rebaseValuePaths)
- scenario: Groups 'view' and 'print' each have an 'enabled' toggle. A row in 'view' has showIf { from: 'group', path: 'enabled' }. Move just that row to 'print'. The rebasing code resolves the original target as 'view.enabled', then falls back to the relative path 'enabled' because the target is outside 'print'. The row now depends on 'print.enabled'. The original dependency can be preserved as a root-relative condition, as layout moves already do.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/valuePaths.ts, packages/prefs-schema/src/condition.ts
- size: function
- cause: out-of-scope targets fall back to the old relative spelling
- confidence: sure

## Moving a section maps distinct settings made from one leaf to the same value path
- where: packages/prefs/src/edit/valuePaths.ts:76 (valueMoves)
- scenario: Inside 'view/style', declare a section with members 'horizontal' and 'vertical' using the same number leaf object. Move the section into 'print/style'. A condition reading 'view.style.vertical' is rewritten to 'print.style.horizontal' because both members resolve through the first identity-map entry. The moved values still have separate keys and the condition should follow 'vertical'.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/valuePaths.ts
- size: function
- cause: repeated member identity collapsed to the first destination
- confidence: sure

## Layout key renames leave entry-relative conditions pointing at the old field
- where: packages/prefs/src/edit/valuePaths.ts:296 (rebaseLayoutConditions)
- scenario: A layout with an existing list of open object entries has fields 'mode' and 'detail', with detail enabled from item path 'mode'. Rename mode to 'kind' with renameLayoutKey. The move includes the wildcard entry path, but rebaseLayoutConditions returns the old spelling unconditionally for item tests. Detail loses its condition target, whereas renameKey on the same shape updates the test.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/valuePaths.ts
- size: function
- cause: item-relative tests skipped for layout edits
- confidence: sure

## Diff reports descendants of an independently moved subgroup as separate moves
- where: packages/prefs/src/edit/schemaExport.ts:237 (pairNodes)
- scenario: Rename group 'view' to 'display', then move its subgroup 'controls' to the root. Diff against the initial schema with origins for both groups and their fields. For 'view/controls/zoom', the first matching moved ancestor is 'view', so the inherited destination is 'display/controls/zoom'. The diff emits a separate move to 'controls/zoom' even though the nearer moved ancestor already accounts for its new position.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/schemaExport.ts
- size: line
- cause: first moved ancestor wins over closest moved ancestor
- confidence: sure

## Copying a section into an object can introduce overlapping value paths
- where: packages/prefs/src/edit/schemaCopy.ts:110 (copyNodes)
- scenario: In a group-root schema, an open object has a nested section holding the numeric setting 'stroke'. Copy a different object's section named 'stroke', containing the member 'stroke.width', directly into the first object. claimTopSectionKey accepts the section name because the existing 'stroke' leaf is under a heading, then replaces that leaf's entry in leafKeys with the new heading. The member's prefix check no longer sees the numeric leaf, so the copied value is placed inside a scalar. The same reservation occurs on a move.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaKeys.ts, packages/prefs/src/edit/schemaCopy.ts, packages/prefs/src/edit/schemaEdit.ts
- size: function
- cause: heading overwrites a value-bearing leaf in the scope map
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

<!-- done: 7 findings, files read: 14 -->
