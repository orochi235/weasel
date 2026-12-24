## Conditions lose sibling fields when an object pref lifts an array
- where: packages/prefs-schema/src/shown.ts:69 (siblingsOf)
- scenario: An object pref uses the array-to-object lift exercised in object.test.ts and has an encoded child that reads another lifted field, as the dash encoding reads width. The field reader lifts the stored array, but the decoder gets the array itself as siblings. The condition compares a different decoded value from the control.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/shown.ts
- size: line
- cause: the sibling lookup accepts every object before consulting the object's lift
- confidence: sure

## Conditions skip decoding when a map path falls back to its actual entry
- where: packages/prefs-schema/src/shown.ts:52 (shownReaderOver)
- scenario: A map item has object fields `style.flag` and an encoded `flag`. With only an entry named `main`, a condition reads `map.main.style.flag`. Use the same schema shape with an encoded `style.flag` that stores `"on"`. The schema lookup initially interprets `main.style` as the entry key and finds `flag`. The value reader notices that key is absent and reads `style.flag` under `main`, but the shown reader returns the raw string after checking the missing key. Comparing the condition against true fails although the control is on.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/holding.ts, packages/prefs-schema/src/judge.ts, packages/prefs-schema/src/shown.ts
- size: design
- cause: the value and decoder lookups use different map entry resolution
- confidence: sure

## Pair declarations that share a partner split across rows
- where: packages/prefs-schema/src/schema.ts:373 (prefPairRows)
- scenario: With fields ordered X, Y, Z, X declares a pair with Z and Y also declares a pair with Z. Both references point forward as required by PrefPair. Z stays on X's row and Y gets a separate row, so Y's declared pair never appears together.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/schema.ts
- size: function
- cause: an existing partner assignment is skipped without reconciling its row
- confidence: sure

## The custom-leaf branch admits incomplete built-in declarations
- where: packages/prefs-schema/src/schema.ts:389 (PrefLeaf)
- scenario: An application supplies `{ kind: 'object', name: 'Stroke', description: '', default: {} }` as a PrefLeaf and omits `children`. This typechecks through PrefCustom. The store takes the built-in object path and repairFields passes missing children to prefSectionLeaves when it reads a saved stroke object. The declaration should be rejected at compile time, as assignment to PrefObject already requires children.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/schema.ts
- size: design
- cause: the open custom kind includes built-in discriminants
- confidence: sure

## Files read

packages/prefs-schema/src/presets.ts
packages/prefs-schema/src/repair.ts
packages/prefs-schema/src/schema.ts
packages/prefs-schema/src/schemaIcon.typetest.ts
packages/prefs-schema/src/scope.ts
packages/prefs-schema/src/scopeSpec.ts
packages/prefs-schema/src/shown.ts

<!-- done: 4 findings, files read: 7 -->
