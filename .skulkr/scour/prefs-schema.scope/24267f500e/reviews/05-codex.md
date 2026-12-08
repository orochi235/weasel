## Sparse stored lists bypass item repair
- where: packages/prefs-schema/src/repair.ts:124 (repairList)
- scenario: Pass a two-slot array with only index 1 set to a number, as can happen after deleting an entry in a caller's array. The list passes its minimum-length check and keeps its hole because both map and every skip it. Reading index 0 yields undefined instead of the numeric item's fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: array iteration skips empty slots
- confidence: sure

## Tag-bearing class instances bypass union field repair
- where: packages/prefs-schema/src/repair.ts:64 (repairPrefValue)
- scenario: Pass a class instance with own fields type = 'box' and width = 900 to a union whose box variant caps width at 100. prefVariantOf accepts the instance, but prefObjectField rejects it as a non-plain object, so the union returns the unchecked width. Either reject the instance as an invalid variant value or apply the variant's field repair.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inconsistent object checks
- confidence: sure

## Closed-scope proposed values bypass leaf repair
- where: packages/prefs-schema/src/scope.ts:102 (prefScopeOptionValue)
- scenario: A numeric pref capped at 100 proposes 150 for a closed selector's dark option. With dark selected and nothing stored, the store returns 150. Storing 150 explicitly for dark returns 100. The proposed member should go through the same leaf constraints as a member of defaultScope or a stored member.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: proposed members enter after scope repair
- confidence: sure

## First write can change an untouched option of a legacy unscoped value
- where: packages/prefs-schema/src/scope.ts:168 (writeDeclared)
- scenario: An older schema stored 8 as a plain value. A new schema scopes the pref by mode with overrides { dark: 0 } and light selected. Both modes still read 8 before the first write. Set 5 for light and dark now reads 0 because the rebuilt scope has no dark member. Dark should retain 8 under the documented first-write preservation rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scope conversion activates proposed overrides
- confidence: sure

## An adjacent pair declaration is dropped when its lead already belongs to a pair
- where: packages/prefs-schema/src/schema.ts:362 (prefPairRows)
- scenario: Three adjacent sibling fields A, B, C declare A paired with B and B paired with C. Both references point to the next sibling as PrefPair requires, but the helper skips B's declaration because A already enrolled it. The surface leaves C on its own without resolving the two declarations together or flagging a conflict.
- evidence: read
- severity: low
- fix:
- size: function
- cause: assigned members skip their own declarations
- confidence: likely

## The scopes field promises a reader operation the store no longer exposes
- where: packages/prefs-schema/src/schema.ts:108 (PrefBase.scopes)
- scenario: An app follows the type reference and tries to let users split or join an open scope through the store. The store exposes reads and writes under selector options, but no split or join methods. Open means an option acquires its own value on write, as the package README and PrefScopeSpec document.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation predates declaration-only scopes
- confidence: sure

## A condition on a lifted object's encoded field loses its sibling values
- where: packages/prefs-schema/src/shown.ts:43 (prefShownReader)
- scenario: Compose prefJudge with prefReader for an object that lifts the stored number 3 to { width: 3, dash: [3, 3] }. A condition on dash receives the lifted array from prefReader, but the encoding receives undefined for siblings because reading the parent returns 3. A width-relative decoder therefore misses the dash option even though the lifted field and width match it.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/holding.ts
- size: function
- cause: sibling lookup uses the unlifted parent
- confidence: sure

## An unset selector can select the literal string option "undefined"
- where: packages/prefs-schema/src/scope.ts:81 (selectionWeights)
- scenario: A plain enum selector declares default: undefined and includes an option whose string value is "undefined". With no selection stored, the snapshot passes the missing value to selectionWeights, which makes the object key "undefined" and gives that option all the weight. A scoped pref with a distinct shared value reads the option's own value even though the selector has no option selected. An implicit write uses the shared member because writeDeclared sees the actual undefined.
- evidence: read
- severity: low
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: missing selection coerced into an option key
- confidence: sure

## Files read

packages/prefs-schema/src/presets.ts
packages/prefs-schema/src/repair.ts
packages/prefs-schema/src/schema.ts
packages/prefs-schema/src/schemaIcon.typetest.ts
packages/prefs-schema/src/scope.ts
packages/prefs-schema/src/scopeSpec.ts
packages/prefs-schema/src/shown.ts
<!-- done: 8 findings, files read: 7 -->
