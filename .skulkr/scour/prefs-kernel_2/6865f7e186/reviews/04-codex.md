## Map reads skip intermediate dotted keys when the longest candidate is absent
- where: packages/prefs-kernel/src/holding.ts:110 (prefEntrySplits)
- scenario: A map of objects declares fields `enabled` and `west.enabled`. Its only entry is `office.east`, with `west.enabled` set to true. Reading `presets.office.east.west.enabled` tries the absent keys `office.east.west` and `office` and returns undefined. The documented first-held-key rule should try `office.east` and read true.
- evidence: read
- severity: medium
- size: function
- cause: split enumeration retains only the longest and first candidates
- confidence: sure

## A map drawn by a custom renderer cannot read a dotted entry key in conditions
- where: packages/prefs-kernel/src/judge.ts:180 (entryAt)
- scenario: A map drawn by an app renderer declares no item, as the kernel allows. Its values include `{ 'office.east': true }`. A condition on `presets.office\.east` should compare true. The itemless branch uses plain dotted lookup, which instead searches for a field named `office\` followed by `east` and returns undefined.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/holding.ts
- size: function
- cause: raw lookup bypasses map path parsing
- confidence: sure

## An ambiguous map path can use one entry's value and another entry's encoding
- where: packages/prefs-kernel/src/holding.ts:94 (insideLeaf)
- scenario: A map has union entries at both `office.east` and `office`. The active variant at `office.east` declares no `enabled` field, though an older saved value still carries `enabled: 'yes'`. The active variant at `office` declares a dotted field `east.enabled` whose encoding reads `'yes'` as true. A condition on `presets.office.east.enabled` fetches the raw value from the longer held key, then decodes it using the shorter key's field. It should compare the value under the longer key's variant, which supplies no encoding for that field.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/shown.ts, packages/prefs-kernel/src/judge.ts
- size: design
- cause: entry selection and descriptor selection use different predicates
- confidence: sure

## A scoped auto preference falls back to its pinned default
- where: packages/prefs-kernel/src/judge.ts:193 (shownValue)
- scenario: A number starts auto with a scoped `auto.value` that supplies a density for compact mode only. Its pinned default is 10. With comfortable mode selected and no computed or shared auto value, `prefReader` returns 10 and a condition testing for 10 holds. The declaration of `auto` in `schema.ts` says the pinned default should never be used in auto mode.
- evidence: read
- severity: medium
- size: function
- cause: scoped resolution always uses the pinned fallback
- confidence: sure

## A map key ending in a backslash cannot be addressed through one of its fields
- where: packages/prefs-kernel/src/holding.ts:124 (prefEntryStep)
- scenario: A map of objects keyed by Windows directory names contains `C:\Work\`, whose `enabled` field is true. Building its field path with the entry step helper yields `directories.C:\Work\.enabled`. The reader treats the separator as a dot inside the key and returns undefined. The generated path should preserve the final backslash and still reach `enabled`.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/statusAt.ts
- size: design
- cause: path syntax escapes dots without escaping the escape character
- confidence: sure

## Files read

packages/prefs-kernel/src/helpers.ts
packages/prefs-kernel/src/helpers.typetest.ts
packages/prefs-kernel/src/holding.ts
packages/prefs-kernel/src/host.ts
packages/prefs-kernel/src/index.ts
packages/prefs-kernel/src/internal.ts
packages/prefs-kernel/src/judge.ts

<!-- done: 5 findings, files read: 7 -->
