## Names beginning with Arabic-Indic digits generate keys the editor rejects
- where: packages/prefs/src/edit/schemaKeys.ts:27 (keyFromName)
- scenario: Derive a key from the name `٢D view` → the name tokenizer keeps the Arabic-Indic digit, but the prefix check only recognizes ASCII digits. The result starts with `٢`, which the identifier check rejects. It should generate a usable key with a leading underscore.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaKeys.ts
- size: line
- cause: ASCII-only digit prefix check after Unicode tokenization
- confidence: sure

## Reused pref definitions make references follow the wrong member when a section moves
- where: packages/prefs/src/edit/valuePaths.ts:76 (valueMoves)
- scenario: Use the same number pref definition as both `width` and `height` in a section under the `frame` object. Move the section into the `shape` object. A condition reading `frame.height` is rewritten to `shape.width` because both old members map by identity to the first new member. It should read `shape.height`.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/valuePaths.ts
- size: function
- cause: one destination per object identity
- confidence: sure

## Moving a section can rename a member merely because it shares the section heading’s key
- where: packages/prefs/src/edit/schemaKeys.ts:106 (claimTopSectionKey)
- scenario: Move the section `style` from one object pref into another empty object pref. The section has a number member also keyed `style`. The heading contributes nothing to the value path and the two keys are in different child maps, yet the move reserves the heading in the flattened leaf map and renames the member to `style2`. The same section can be inserted with both original keys by `addNode`.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaKeys.ts, packages/prefs/src/edit/schemaEdit.ts, packages/prefs/src/edit/schemaCopy.ts
- size: function
- cause: section heading reserved in a non-panel leaf namespace
- confidence: sure

## A layout condition loses its setting when only the setting moves out of its group
- where: packages/prefs/src/edit/valuePaths.ts:300 (rebaseLayoutConditions)
- scenario: Open a hand-authored layout containing a local boolean `page.enabled` and a row on that page with `showIf: { from: 'group', path: 'enabled' }`. Move the boolean to another page. The condition's group stays the same, so the code keeps it relative and falls back to `enabled` when the destination is outside that group. It should follow the layout's own setting to the new absolute path.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/valuePaths.ts
- size: function
- cause: a relative test is converted only when the reader changes groups
- confidence: sure

## A copied pref moved after submission can pick up the original pref’s code
- where: packages/prefs/src/edit/sent.ts:38 (originsTaken)
- scenario: Copy a pref with a code-backed encoding and submit the original and the copy. Both packed encodings point at the original source slot. Rename the copy before the host accepts. If the host defines the accepted copy's encoding separately, the renamed copy gets the encoding from whichever accepted slot was visited first, typically the original. It should keep the accepted copy's encoding when it follows that row to its new key.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/sent.ts, packages/prefs/src/edit/draft.ts
- size: design
- cause: one accepted destination per shared code origin
- confidence: sure

## A custom link can introduce duplicate value keys through its section members
- where: packages/prefs/src/edit/schemaCopy.ts:58 (aliasNodes)
- scenario: Supply a `LinkRule` whose `of` returns a section containing a number member keyed `width`, and link into a section-root panel that already has a `width` leaf in another section. The destination check accepts the section and only reserves its heading key, so the result contains two controls for the same value path. The editor should reject or rekey the conflicting member, as its section insertion and copy paths do.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/schemaCopy.ts
- size: function
- cause: link insertion validates the top-level key only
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
