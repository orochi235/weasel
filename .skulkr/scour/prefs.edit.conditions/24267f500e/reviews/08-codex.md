## A shared union field's condition picker hides valid options from later variants
- where: packages/prefs/src/edit/conditionLeaves.ts:45 (fieldsOf)
- scenario: A union's two variants each declare an enum field named `mode`. The first offers `solid`, and the second offers `dashed`. The condition checker accepts a test of `shape.mode` against `dashed`, but the picker takes its choices from the first variant and cannot author or select that value.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/conditionLeaves.ts
- size: function
- cause: first variant supplies the entire field descriptor
- confidence: sure

## Conditions inside a registered object type disappear from structure diagnostics
- where: packages/prefs/src/edit/conditionMarks.ts:48 (rowless)
- scenario: A registered object type has a child with `showIf: {path: 'view.grid'}`. Use the type in a schema without that path. The schema-wide checker finds the missing leaf, but the structure tree marks neither the typed object nor any ancestor. Its fields have no tree rows, and both the regular and rowless walks use the tree's child accessor, which returns no children for a typed object.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/conditionMarks.ts
- size: function
- cause: visible tree children used for rowless condition traversal
- confidence: sure

## Renaming a layout-owned setting breaks tests that read it
- where: packages/prefs/src/edit/layoutEdit.ts:8 (renameLayoutKey)
- scenario: Open a layout that already contains a local boolean `flag` and an alias shown when `{path: 'flag'}` holds. Rename the local key to `visible`. The edit is allowed, but the test still reads `flag`. If the underlying dialog also declares `flag`, the test silently switches to the dialog's value. Moving the local setting through `moveLayoutNodes` has the same problem.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/layoutEdit.ts, packages/prefs/src/edit/assetSetEdit.ts
- size: function
- cause: layout edits skip rebasing all references, including conditions resolved locally
- confidence: sure

## Conditions can be offered twice with conflicting controls for a section value
- where: packages/prefs/src/edit/conditionLeaves.ts:74 (conditionLeaves)
- scenario: A section declares an object `style` with a numeric `width` field and an explicit leaf keyed `style.width` of another kind. Path resolution takes the exact leaf, but the condition picker enumerates the object's field and the exact leaf with the same key. The first match can supply the numeric controls even though the test actually reads the explicit leaf.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/conditionLeaves.ts
- size: function
- cause: candidate enumeration bypasses exact-path precedence
- confidence: sure

## Drafts can restore a moved node's code from a different node
- where: packages/prefs/src/edit/draft.ts:88 (codeOrigins)
- scenario: Two settings share an encoding object in the baseline. Move the first setting and save the draft. In the next baseline, change only the second setting's encoding. The moved setting's saved reference points to the second setting because its identity was indexed last. The carried draft gives the moved setting the second setting's new encoding, even though the first setting's encoding still exists in the source.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts
- size: design
- cause: shared attribute identity collapses distinct source locations
- confidence: sure

## Converting a clearable registered enum to a plain enum gives it an invalid default
- where: packages/prefs/src/edit/kindSchemas.ts:315 (convertLeaf)
- scenario: Convert a registered clearable enum with options `light` and `dark` and an undefined default to the plain Enum kind. The conversion keeps the options and clearable flag, but it retains the blank enum's default `a`. The result has a default forbidden by the clearable enum contract, and the editor hides the Default row while the flag is set.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/kindSchemas.ts
- size: function
- cause: conversion keeps the seed default after carrying attributes that invalidate it
- confidence: sure

## Alpha-enabled color defaults have no opacity control in the attribute editor
- where: packages/prefs/src/edit/kindSchemas.ts:90 (valueAttr)
- scenario: Edit the default of a color pref declared with `alpha: true` and `default: '#11223380'`. The generated color control omits the original alpha flag. Changing RGB keeps the existing opacity, but the author cannot change the opacity itself. The same generated control is used for the auto value and for an entry default.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/kindSchemas.ts
- size: line
- cause: generated color attribute drops the alpha flag
- confidence: sure

## Reused schema objects produce phantom moves in the change report
- where: packages/prefs/src/edit/nodeOrigins.ts:26 (trackOrigins)
- scenario: A schema uses the same registered leaf object at keys `a` and `b`. Edit an unrelated setting. Both untouched rows resolve to origin `a`, so the diff claims that `a` moved to `b` and that a new row appeared at `a`. Only the unrelated setting should appear in the change report.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/nodeOrigins.ts, packages/prefs/src/edit/schemaExport.ts
- size: design
- cause: one origin per object identity instead of per occurrence
- confidence: sure

## A custom attribute named $data is mistaken for a draft marker
- where: packages/prefs/src/edit/draft.ts:122 (packAttrs)
- scenario: A custom kind declares a string attribute named `$data`, and its leaf sets it to `'hello'`. Save and reopen a draft. The packed node holds that key directly, so unpacking treats the whole node as a marker and returns an empty object from the string payload. The leaf's kind and attributes disappear along with the edit.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: marker escaping applies to maps and attribute values but skips node attribute keys
- confidence: sure

## An unrelated edit to a schema with a bigint attribute makes its saved draft crash on open
- where: packages/prefs/src/edit/draft.ts:311 (openDraft)
- scenario: A custom pref has a bigint default such as `9007199254740993n`. Rename another setting, save, and reopen the editor. The storage writer can save the bigint as a digit string, but `openDraft` serializes the packed live baseline with raw `JSON.stringify`, which throws. A draft round trip should preserve the bigint and reopen with the rename.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: pack leaves bigint to two incompatible JSON serializers
- confidence: sure

## Adding a numeric bound can create an empty interval at large finite values
- where: packages/prefs/src/edit/conditionRows.ts:139 (withBound)
- scenario: Add an upper bound to an existing `above: 1e20` condition. Adding 1 rounds to the original double, so the new test requires a number to be both above and at most `1e20`. The new bound should start at a representable value beyond the strict threshold.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/conditionRows.ts
- size: function
- cause: fixed unit offset can round away
- confidence: sure

## Files read

packages/prefs/src/edit/conditionGroups.ts
packages/prefs/src/edit/conditionLeaves.ts
packages/prefs/src/edit/conditionMarks.ts
packages/prefs/src/edit/conditionRows.ts
packages/prefs/src/edit/document.ts
packages/prefs/src/edit/draft.ts
packages/prefs/src/edit/draftChangedAssets.ts
packages/prefs/src/edit/folds.ts
packages/prefs/src/edit/kindAttrTable.ts
packages/prefs/src/edit/kindSchemas.ts
packages/prefs/src/edit/layoutEdit.ts
packages/prefs/src/edit/loose.ts
packages/prefs/src/edit/nodeOrigins.ts

<!-- done: 11 findings, files read: 13 -->
