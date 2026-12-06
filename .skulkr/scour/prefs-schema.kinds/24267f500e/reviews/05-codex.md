## Overlay readers lose local selectors when reading a base-schema preference
- where: packages/prefs-schema/src/judge.ts:94 (prefReader)
- scenario: A base schema has `mode` defaulting to `draft` and `quality` scoped by `mode`, with different values for draft and final. An overlay declares the same `mode` with a default of `final`. With no stored mode, reading `mode` through the overlay gives `final`, but reading `quality` delegates to a base-only reader and selects the draft value. Both reads should use the effective mode in the overlay.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: delegated reader resolves selectors in the base schema alone
- confidence: sure

## Conditions treat a cleared number as if it still had its default
- where: packages/prefs-schema/src/judge.ts:167 (unsetValue)
- scenario: A clearable number has default 4. After the user clears the input, the control sees no value through `prefValueOrDefault`, while `prefReader` returns 4 and a dependent condition such as `atLeast: 1` stays true. The same fallback happens for a clearable number in an object or collection entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unset reader applies the ordinary default to clearable leaves
- confidence: sure

## Clearing a missing dotted field deletes its scalar parent
- where: packages/prefs-schema/src/object.ts:46 (withField)
- scenario: Clear `nib.angle` on an object holding `{ nib: 'round', width: 2 }`. The reader finds no angle through the scalar, but the writer replaces the scalar with an empty scratch object and then drops `nib` entirely. Clearing the missing angle should preserve the stored nib.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clearing descends through a scalar using a synthetic empty object
- confidence: sure

## A scalar override for a parameter group is silently ignored
- where: packages/prefs-schema/src/params.ts:141 (defaultsIn)
- scenario: A shape declares `look` as a group and a JSON override supplies `{ look: false }`. The recursion treats every child as absent and returns the group's regular defaults. A supplied group override of the wrong type should produce an error at `look`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group recursion runs before validating the override's shape
- confidence: sure

## A valid external enum default cannot replace an invalid inline default
- where: packages/prefs-schema/src/params.ts:144 (defaultsIn)
- scenario: A library changes a parameter's options to `['soft', 'hard']` and supplies `{ mode: 'hard' }` in its external defaults, with an old inline default of `'medium'` still in its JSON description. The inline value throws before the supplied default is considered. The external default is documented as standing in for the inline one and belongs to the current options.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validates the overridden enum default first
- confidence: sure

## A shorter declared path hides a more specific compound declaration
- where: packages/prefs-schema/src/holding.ts:43 (amongFields)
- scenario: A section declares an app-defined leaf at `style` and an object leaf at `style.border` with a `width` field defaulting to 2. A condition reading `style.border.width` uses the first prefix, `style`, and sees a raw value instead of the width's default or schema. Reordering the two rows changes the result. The most specific declared leaf should describe the path.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/judge.ts
- size: function
- cause: first matching prefix wins instead of the longest
- confidence: sure

## Root conditions cannot address map entries whose keys contain dots
- where: packages/prefs-schema/src/holding.ts:67 (insideLeaf)
- scenario: The map editor accepts a key such as `example.com` and stores it as one key. A condition on `hosts.example.com` splits the key at the dot, so it reads nothing from that entry or reads a different nested value under `example`. Root conditions need a way to name the literal key.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/judge.ts
- size: design
- cause: map keys and path separators share the same unescaped syntax
- confidence: sure

## A form reader ignores the selected branch of a stored scope after redeclaration
- where: packages/prefs-schema/src/judge.ts:158 (shownValue)
- scenario: A number was stored per `mode` with a distinct final value. A later schema removes that number's scope declaration while retaining the `mode` enum. The store still selects the final branch by the stored selector, but a form reader over those stored values builds no selection and uses the shared value. A condition on the number then sees the wrong branch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection follows current declarations only
- confidence: sure

## Encoded leaves promise the control type for a stored value
- where: packages/prefs-schema/src/paths.ts:53 (PrefValueOf)
- scenario: A boolean leaf encodes italic as the string `'italic'`. A typed store's `get` promises a boolean but returns the stored string, and `set` rejects that string in TypeScript. An enum that stores dash arrays has the same mismatch between its option type and the value the store reads and writes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: value inference ignores encodings
- confidence: sure

## An object literal's default becomes the type of the entire preference
- where: packages/prefs-schema/src/paths.ts:64 (PrefValueOf)
- scenario: An object preference declares a numeric `width` and starts with `{ width: 1 }` in a const schema. Typed writes can be rejected for valid values such as `{ width: 2 }` or `{}` because the fallback derives the stored type from the initial object instead of the fields and their optionality. A leaf with an empty default can conversely allow a field value of the wrong type.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: objects fall through to default-based inference
- confidence: sure

## Union value types expose dotted fields as literal keys
- where: packages/prefs-schema/src/paths.ts:39 (PrefFieldsOf)
- scenario: A union variant declares `'nib.angle'` as a numeric field. The editor and repair logic read and write `{ nib: { angle: 45 } }`, while the inferred variant offers an optional property literally named `'nib.angle'` and rejects `nib` in a typed object-literal write.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: field type mapping preserves dotted keys without nesting them
- confidence: sure

## An inherited field's encoding receives the overlay object's defaults
- where: packages/prefs-schema/src/judge.ts:56 (prefJudge)
- scenario: The base schema declares `stroke.dash` with an encoding that compares dash length to sibling `width`, and defaults `stroke` to a width of 2 and dash of `[2]`. The overlay declares its own `stroke` with a width of 4 and no dash leaf. With an empty value tree, the judge takes the dash value and its encoding from the base schema, but the encoding's separate read of `stroke` takes the width from the overlay. The inherited dash is decoded against the wrong object's default.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/shown.ts
- size: design
- cause: field and encoding context resolve schema ownership independently
- confidence: sure

## Files read
packages/prefs-schema/src/holding.ts
packages/prefs-schema/src/index.ts
packages/prefs-schema/src/internal.ts
packages/prefs-schema/src/judge.ts
packages/prefs-schema/src/label.ts
packages/prefs-schema/src/leafValue.ts
packages/prefs-schema/src/list.ts
packages/prefs-schema/src/map.ts
packages/prefs-schema/src/number.ts
packages/prefs-schema/src/object.ts
packages/prefs-schema/src/params.ts
packages/prefs-schema/src/paths.ts
<!-- done: 12 findings, files read: 12 -->
