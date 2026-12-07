## A layout section disables the switch that can re-enable its enclosing object
- where: packages/prefs-schema/src/status.ts:149 (members)
- scenario: An object with enableIf on settings.on lays out its on field inside a section. With on false, the section receives the object's disabled status and passes it down, so the user cannot turn the object back on. Moving the field out of the section restores the exemption without changing its value path.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/statusAt.ts
- size: design
- cause: section traversal discards the enclosing owner's switch exemption
- confidence: sure

## An object lock spares the list on the way to its switch but loses the restriction inside it
- where: packages/prefs-schema/src/status.ts:112 (inside)
- scenario: An object's enableIf reads settings.rows.0.on. With that switch false, the list is correctly spared on the way to the switch, but entering its item drops switchOf. Every entry and unrelated field such as settings.rows.0.label is then enabled even though the object is locked.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/statusAt.ts
- size: design
- cause: list and map descent drops the inherited switch restriction
- confidence: sure

## A list item's root-relative switch is disabled in the drawing pass
- where: packages/prefs-schema/src/status.ts:112 (inside)
- scenario: A list item's enableIf reads rows.0.on from the root. With that value false, prefStatusAt for rows.0.on spares the switch, but applyPrefConditions compares the condition path against rows.*.on and marks the switch disabled. The per-entry pass defers the root-only condition and cannot correct the wildcard mark.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/statusAt.ts
- size: design
- cause: concrete switch path compared with a wildcard path
- confidence: sure

## An overlapping section path can hide the status of a longer declared path
- where: packages/prefs-schema/src/statusAt.ts:145 (statusMatching)
- scenario: A section declares an object a with no b child, followed by an object keyed a.b whose field c is disabled. A query for a.b.c takes the first prefix a, and statusInside returns the first object's enabled status. The draw walk marks a.b.c disabled from the a.b declaration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first prefix match stops traversal even when another member describes the field
- confidence: sure

## One list item's union variant can disable a field in a different variant
- where: packages/prefs-schema/src/status.ts:118 (inside)
- scenario: A list has union items whose linear and radial variants both declare angle. Linear angle has a failing root-only enableIf and radial angle has none. The schema pass defers the item tag test and marks the shared wildcard path fills.*.angle disabled. A radial entry's local pass adds no disabled mark, but the renderer still applies the wildcard mark to its angle. The concrete status lookup selects radial and reports angle enabled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/entry.ts
- size: design
- cause: a wildcard mark merges statuses from mutually exclusive variants
- confidence: sure

## Two enclosing locks can lose one restriction on the way to their switches
- where: packages/prefs-schema/src/statusAt.ts:82 (prefSwitchOf)
- scenario: A group gates on opts.sub.x and its opts object independently gates on opts.sub.y. Both switches are false. The sub object is on the way to both switches, but only the group's exemption is passed into sub, so x takes input despite the opts object's lock.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/status.ts
- size: design
- cause: one switchOf slot drops the nearer lock
- confidence: sure

## A pruned section can still appear in hidden
- where: packages/prefs-schema/src/status.ts:161 (section)
- scenario: Apply conditions with keepHidden true and keepEmpty false to a schema with an empty section whose showIf fails. The section is removed from shown, but its path is inserted into hidden before the empty-section check. Hidden is documented as naming nodes retained in shown.
- evidence: read
- severity: low
- fix:
- size: line
- cause: status recorded before deciding to keep the section
- confidence: sure

## A custom display suffix can parse in the wrong unit
- where: packages/prefs-schema/src/unit.ts:148 (prefUnit)
- scenario: Build prefUnit(METRIC_MM, 'cm', { suffix: 'mm' }). The field displays 2mm for 20 stored millimeters, but typing that display text converts to 2 stored millimeters. The system's mm entry overwrites the identity conversion initially assigned to the requested display suffix.
- evidence: read
- severity: low
- fix:
- size: line
- cause: system unit entries overwrite the display suffix
- confidence: sure

## Resolving a class-based function unit loses its conversion methods
- where: packages/prefs-schema/src/unit.ts:98 (resolvePrefUnit)
- scenario: Pass an instance of a class implementing PrefFunctionUnit with prototype methods toDisplay and fromDisplay. The function-form check succeeds, but spreading the instance omits those methods, so calling the resolved unit's fromDisplay throws. A prototype format method that reads instance state is also returned without its original receiver.
- evidence: read
- severity: low
- fix:
- size: function
- cause: object spread copies neither prototype methods nor their receiver
- confidence: sure

## The test value generator fails on one-sided bounds beyond a million
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:209 (valueOf)
- scenario: Ask valueOf for a valid number leaf with min 2000000 and no max. It constructs a double arbitrary with min 2000000 and max 1000000, which fast-check rejects instead of producing admitted values. A max below -1000000 fails symmetrically.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hard-coded fallback bounds can invert the range
- confidence: sure

## The test oracle skips validation for fields in layout sections
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:199 (fieldsAdmit)
- scenario: Describe an object's numeric width inside a section named layout and check admits for { width: 'wide' }. The oracle checks for a stored layout property, finds none, and accepts the invalid width. The value generator also looks up the section key as a leaf and never generates its width field.
- evidence: read
- severity: low
- fix:
- size: function
- cause: object helpers treat a layout section as a value field
- confidence: sure

## A section can share its status key with an ordinary leaf
- where: packages/prefs-schema/src/statusAt.ts:30 (prefSectionPath)
- scenario: A root section contains a disabled layout section named look and an unrelated enabled leaf keyed #look, a valid string key. Both are named #look in the status sets, so the layout section's mark reports the leaf disabled despite prefStatusAt finding it enabled.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs
- size: design
- cause: a literal marker can occur in an unescaped value path
- confidence: sure

## Decimal unit conversion can retain cancellation error after rounding
- where: packages/prefs-schema/src/unit.ts:90 (storedOf)
- scenario: Convert display value 1000000.000000001 with scale 10 and offset -10000000. The exact decimal answer is 0.00000001. The binary product and subtraction produce approximately 0.00000001117587, which the function rounds to 0.000000011, contrary to the promised short-decimal conversion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounding after binary multiplication and cancellation
- confidence: sure

## Files read

packages/prefs-schema/src/status.ts
packages/prefs-schema/src/statusAt.ts
packages/prefs-schema/src/testing/pbt.fixture.ts
packages/prefs-schema/src/union.ts
packages/prefs-schema/src/unit.ts

<!-- done: 13 findings, files read: 5 -->
