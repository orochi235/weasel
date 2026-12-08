## List repair leaves sparse entries unvalidated
- where: packages/prefs-schema/src/repair.ts:124 (repairList)
- scenario: A caller passes a sparse two-slot numeric list with only index 1 set to 5 and an item default of 10. Reading it returns the same sparse array, so index 0 reads as undefined even though an explicit undefined at that index is repaired to 10.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/repair.ts
- size: line
- cause: map and every skip holes
- confidence: sure

## Paint repair lets a truncated gradient crash its preview
- where: packages/prefs-schema/src/repair.ts:51 (repairPrefValue)
- scenario: A stored paint contains only {"kind":"linear-gradient"}, for example after an incomplete settings import. Repair returns it unchanged because isPaint accepts any string kind. paintPreviewCss then dereferences paint.to.x and throws instead of receiving the leaf default.
- evidence: read
- severity: medium
- fix: packages/paint/src/isPaint.ts
- size: function
- cause: shallow paint discriminator check
- confidence: sure

## Scope override proposals bypass preference repair
- where: packages/prefs-schema/src/scope.ts:101 (prefScopeOptionValue)
- scenario: A number pref with max 10 has a closed mode override proposal of 20 for dark. Before the user writes it, the store returns 20. Writing the same 20 for dark makes it read as 10. The empty default scope goes through repairScope, but its proposal is selected only later, during scope resolution.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts, packages/prefs-schema/src/judge.ts
- size: design
- cause: declaration fallback bypasses member repair
- confidence: sure

## An unresolved scope used as the fallback can loop forever
- where: packages/prefs-schema/src/scope.ts:134 (prefScopeValue)
- scenario: A caller supplies an empty scope for an admitted document selector as the fallback, hoping to use that scope as a secondary default. With an empty selection and no shared value in either scope, resolution reaches the fallback and keeps resolving it to itself. weighScope also recurses on the same fallback if the selection instead names a document absent from both scopes.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/scope.ts
- size: function
- cause: scope resolution recursively reuses its terminal fallback
- confidence: sure

## Numeric option names override declared order when weighted reads tie
- where: packages/prefs-schema/src/scope.ts:123 (weighScope)
- scenario: An enum selector declares options "10" then "2". A scoped boolean holds true for "10" and false for "2". At equal weights the store's first-option tie break gives false, although the README promises the first declared option. weightsUnder builds the record in schema order, but Object.entries enumerates integer-like keys numerically.
- evidence: read
- severity: low
- fix: packages/prefs/src/snapshot.ts
- size: design
- cause: object key enumeration loses selector option order
- confidence: sure

## Scope detection consumes an ordinary map with two matching keys
- where: packages/prefs-schema/src/scope.ts:62 (isPrefScope)
- scenario: An unscoped map with an app-defined item kind stores {"$by":"mode","$in":{}} as two user keys. On reading, the store interprets it as an empty scope for mode and returns the map default instead of the two entries. The map contract allows arbitrary string keys, and snapshot repair checks scope shape before the map kind.
- evidence: read
- severity: low
- fix: packages/prefs/src/snapshot.ts, packages/prefs/src/stamp.ts
- size: design
- cause: scope wire shape overlaps valid preference data
- confidence: sure

## The scopes declaration tells readers they can split and join open settings
- where: packages/prefs-schema/src/schema.ts:108 (PrefBase.scopes)
- scenario: A consumer follows the type documentation and reads an open document-scoped pref with two document selections, expecting the reader to split the value into per-document entries or join it back. Neither read changes the scope. The scope spec and prefs README explicitly assign that behavior to the declaration and writes.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/schema.ts
- size: line
- cause: stale description of scope ownership
- confidence: sure

## Files read

packages/prefs-schema/src/presets.ts
packages/prefs-schema/src/repair.ts
packages/prefs-schema/src/schema.ts
packages/prefs-schema/src/schemaIcon.typetest.ts
packages/prefs-schema/src/scope.ts
packages/prefs-schema/src/scopeSpec.ts
packages/prefs-schema/src/shown.ts

<!-- done: 7 findings, files read: 7 -->
