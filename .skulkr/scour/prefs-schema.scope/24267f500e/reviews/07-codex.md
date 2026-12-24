## Conditions lift scalar siblings with the first variant's object schema
- where: packages/prefs-schema/src/shown.ts:70 (siblingsOf)
- scenario: Two variants describe body as an object with different fromScalar conversions. The second variant is active and holds a scalar body. For a condition on body’s encoded child, shownReaderOver finds the second variant’s child encoding, then lifts the siblings with the first variant’s conversion. An encoding that compares a stored dash array to its sibling width can therefore return the wrong option. The siblings should use the same active variant as the child read.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/shown.ts
- size: function
- cause: sibling schema lookup ignores variant guards
- confidence: sure

## Conditions skip the scalar lift for array-backed objects
- where: packages/prefs-schema/src/shown.ts:69 (siblingsOf)
- scenario: An object leaf represents a legacy tuple as named fields through fromScalar. When the reader returns the array at the object path and a lifted value at the child path, an encoded child receives the array as siblings. An encoding using a named field such as width sees undefined, whereas prefObjectOf supplies the lifted width.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/shown.ts
- size: function
- cause: object detection differs from prefObjectOf
- confidence: sure

## A nested override supplied by the declaration stops being scoped after one write
- where: packages/prefs-schema/src/scope.ts:226 (writeDeclared)
- scenario: Declare size per mode and density, with a record override for dark mode containing a density scope with compact 2 and roomy 8. With no stored dark override, prefScopeMember reads that declared scope. Editing dark and compact to 3 writes dark as the plain value 3, so dark and roomy also becomes 3. An existing nested override stored in $in keeps its other density value on the same edit.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/scope.ts
- size: function
- cause: write only checks stored own values for an existing nested scope
- confidence: sure

## Weighted reads can throw on a compact shared scope
- where: packages/prefs-schema/src/scope.ts:167 (scaled)
- scenario: Give a preference an empty nested scope with 20 two-option selectors and positive weights for both options of each selector. prefScopedDefault creates only 20 scope objects, but weighScope enumerates over a million fallback alternatives and spreads them into Math.max, exceeding the JavaScript engine's argument limit. The weighted read should resolve the fallback.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/scope.ts
- size: function
- cause: unbounded argument spread over weighted alternatives
- confidence: sure

## The open leaf type lets incomplete built-in schemas reach built-in handlers
- where: packages/prefs-schema/src/schema.ts:389 (PrefLeaf)
- scenario: A caller annotates a group as PrefGroup and adds a union child with kind, name, description, default and tag, forgetting variants. The permissive PrefCustom arm accepts it, isBuiltinPref reports true, and repairing a stored object with a string tag throws when prefVariantOf tests the missing variants table. The schema type should reject this declaration where the group is defined.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/schema.ts
- size: design
- cause: custom kind includes built-in discriminants
- confidence: sure

## Pair declarations that share a later field assign conflicting rows
- where: packages/prefs-schema/src/schema.ts:373 (prefPairRows)
- scenario: Three siblings appear in order a, b, c. Both a and b declare a pair with c, satisfying the declared ordering requirement. The result puts a and c on a's row and leaves b on a separate row, silently dropping b's declared pairing. The declarations need to resolve to one row or be rejected as conflicting.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/schema.ts
- size: function
- cause: previously assigned partner never merges its row
- confidence: sure

## Files read

packages/prefs-schema/src/presets.ts
packages/prefs-schema/src/repair.ts
packages/prefs-schema/src/schema.ts
packages/prefs-schema/src/schemaIcon.typetest.ts
packages/prefs-schema/src/scope.ts
packages/prefs-schema/src/scopeSpec.ts
packages/prefs-schema/src/shown.ts

<!-- done: 6 findings, files read: 7 -->
