## Condition path lookup throws for a list or map kind without an item schema
- where: packages/prefs-schema/src/holding.ts:71 (insideLeaf)
- scenario: An app-defined renderer uses a list-kind leaf without an item schema and stores [{ enabled: true }]. A condition reads list.0.enabled. Lookup recurses into an undefined item and throws. The raw value should remain readable without an item schema.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unchecked item dereference
- confidence: sure

## A collection with no schema for an entry field masks the over schema
- where: packages/prefs-schema/src/holding.ts:72 (insideLeaf)
- scenario: A panel declares rows as a list of objects with only a width field. The over schema specifically describes rows.0.enabled as an encoded boolean. A condition reading rows.0.enabled is never decoded against the over schema because lookup turns the failed field lookup into UNSEEN and selects the panel. An explicitly described field in the over schema should supply the decoding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: untyped fallback wins over an explicit declaration
- confidence: sure

## Scalar-lifted object fields lose their siblings during condition decoding
- where: packages/prefs-schema/src/judge.ts:100 (prefReader)
- scenario: A legacy scalar object lifts to { bold: 'yes', inherited: true }, and the bold encoding reads both its stored value and siblings.inherited. The reader lifts the scalar when reading style.bold, but returns the scalar when the decoder reads style for sibling context. The condition sees the wrong boolean or throws instead of evaluating as it would for the equivalent stored object.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/shown.ts
- size: function
- cause: field and sibling reads use different object representations
- confidence: sure

## Clearable numbers read as their reset default in conditions
- where: packages/prefs-schema/src/judge.ts:167 (unsetValue)
- scenario: A clearable number has default 5. After the user clears it, the stored value is undefined and the control shows an empty field. A condition testing whether it equals 5 passes because the reader restores the default.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing clearable check when resolving absence
- confidence: sure

## List length limits are ignored by condition reads
- where: packages/prefs-schema/src/judge.ts:129 (fieldValue)
- scenario: A stored list [false, true] predates a reduction to maxItems: 1. A condition reading flags.1 still sees true through prefReader, although the list schema says the stored list reads cut to the limit. Likewise, a list shorter than minItems is read directly instead of through its default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw collection read bypasses schema length limits
- confidence: sure

## A label in the panel shadows a value in the over schema
- where: packages/prefs-schema/src/holding.ts:110 (prefSchemaHolding)
- scenario: A panel section has a label keyed enabled and is drawn over a schema with a boolean enabled defaulting to true. A condition on enabled reads the label and sees undefined. Because the label holds no value, the over schema should supply the boolean.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: schema selection treats valueless leaves as value holders
- confidence: sure

## Clearing an absent nested field deletes the scalar at its parent
- where: packages/prefs-schema/src/object.ts:46 (withField)
- scenario: Clearing nib.angle in an object holding { nib: 'round', width: 2 } returns { width: 2 }. The scalar has no angle to clear, so nib should stay round. This can affect an object that uses a preset name as a compact representation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: deletion descends through a synthetic empty object
- confidence: sure

## A valid external enum default cannot replace an obsolete inline default
- where: packages/prefs-schema/src/params.ts:144 (defaultsIn)
- scenario: A param declares options ['soft', 'hard'] with an old default of 'medium', and the library passes { mode: 'hard' } as its separate defaults. The call throws while validating the superseded inline default before it looks at the provided value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inline default validated before applying override
- confidence: sure

## A scalar override for a parameter group is silently discarded
- where: packages/prefs-schema/src/params.ts:140 (defaultsIn)
- scenario: A library changes look from a boolean param to a group containing enabled and still passes { look: false } as defaults. It gets the group's built-in defaults without an error, even though the supplied override is the wrong type for the group.
- evidence: read
- severity: low
- fix:
- size: line
- cause: group override shape is never validated
- confidence: sure

## Numeric schema keys disappear from dotted path types
- where: packages/prefs-schema/src/paths.ts:10 (PrefPath)
- scenario: A literal group constructed with pref.group('Levels', { 1: pref.number('Level 1', 5) }) supports the runtime path '1', since the object key is a string at runtime. Its inferred key is the number literal 1, so PrefPath drops it and a typed store refuses get('1'). The same string-only filtering drops numeric group paths and union variant keys.
- evidence: read
- severity: low
- fix:
- size: design
- cause: numeric literal keys are excluded instead of stringified
- confidence: sure

## Union value types expose dotted field paths as literal property names
- where: packages/prefs-schema/src/paths.ts:40 (PrefFieldsOf)
- scenario: A linear variant declares a number child at 'nib.angle'. Object editing and reading store it as { type: 'linear', nib: { angle: 45 } }. The inferred union value type declares an optional literal 'nib.angle' property and gives callers no nib property to read.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: relative field paths are mapped as flat property keys
- confidence: sure

## Encoded leaves advertise display values as their stored value types
- where: packages/prefs-schema/src/paths.ts:53 (PrefValueOf)
- scenario: A boolean leaf encodes italic as strings 'italic' and 'normal'. repairPrefValue leaves the strings intact, but the store's typed get promises boolean and typed set refuses the actual strings. An enum encoding that stores a dash array has the same mismatch with its option-string type.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/schema.ts
- size: design
- cause: value type inference ignores the encoding's storage representation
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
