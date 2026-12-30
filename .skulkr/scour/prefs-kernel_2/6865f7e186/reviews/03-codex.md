## A map read skips valid intermediate dotted keys
- where: packages/prefs-kernel/src/holding.ts:110 (prefEntrySplits)
- scenario: An object-valued map has fields at `size` and `large.size` and contains only the key `office.east`, with `{ large: { size: 12 } }` as its entry. Reading `presets.office.east.large.size` tries `office.east.large` and `office` and returns undefined. It should also try the held key `office.east` and read 12, following the documented order of matching keys.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: candidate enumeration keeps only the longest and first splits
- confidence: sure

## A literal map key ending in a backslash cannot address an entry field
- where: packages/prefs-kernel/src/holding.ts:121 (prefPathSteps)
- scenario: A map keyed by Windows directory strings has an object entry for `C:\work\` with an `enabled` field. Joining the key from `prefEntryStep` with `.enabled` makes the final backslash escape the field separator, so the reader looks up the single key `C:\work.enabled`. The map should support field reads for string keys ending in a backslash.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/statusAt.ts
- size: design
- cause: map path escaping has no escape for a literal backslash
- confidence: sure

## Reading a list's length treats it as an element
- where: packages/prefs-kernel/src/judge.ts:183 (entryAt)
- scenario: A list of objects has two rows. A condition testing `rows.length` against 2 gets undefined when the object item cannot lift the number, because the reader passes the array's own length property through the item reader. A list entry path must resolve to an index, and a read of the array's length must agree with the actual array property.
- evidence: read
- severity: low
- fix:
- size: function
- cause: runtime lookup checks ownership without applying the list index rule
- confidence: likely

## A missing auto scope member falls back to the pinned default
- where: packages/prefs-kernel/src/judge.ts:193 (shownValue)
- scenario: A number starts auto, has pinned default 3, and declares an auto value split by mode with a member only for light mode. With dark mode selected and no value stored, `prefReader` returns 3 and a condition comparing against 3 succeeds. The auto value should be absent. The store's `autoHeldOf` uses undefined as the fallback, and `PrefAuto.value` documents that auto never reads the pinned default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: auto resolution reuses the pinned fallback
- confidence: sure

## A missing stored scope member ignores the selected split default
- where: packages/prefs-kernel/src/judge.ts:216 (scopedValue)
- scenario: Use the `gap` fixture from `packages/prefs/src/store.defaultScope.test.ts`, with plain default 4 and split default 6 in light mode. Give it a stored mode scope with only a dark member and select light. `prefReader` returns 4, so a condition on that reader disagrees with the store's light-mode value of 6.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing stored members bypass the declared default scope
- confidence: sure

## A map condition can decode an entry using a different entry's variant
- where: packages/prefs-kernel/src/holding.ts:94 (insideLeaf)
- scenario: A map of unions has a variant declaring encoded boolean `enabled`, another declaring encoded boolean `east.enabled`, and a third declaring neither. Store the second variant at `office` and the third at `office.east`. Reading `presets.office.east.enabled` selects the held `office.east` key. The judge skips that key's inactive variant candidates and tries the schema under `office` instead, so an encoding whose read of undefined returns true can make the condition pass even though the selected entry has no such field.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/shown.ts
- size: design
- cause: entry precedence is resolved independently of active field selection
- confidence: sure

## Files read

packages/prefs-kernel/src/helpers.ts
packages/prefs-kernel/src/helpers.typetest.ts
packages/prefs-kernel/src/holding.ts
packages/prefs-kernel/src/host.ts
packages/prefs-kernel/src/index.ts
packages/prefs-kernel/src/internal.ts
packages/prefs-kernel/src/judge.ts

<!-- done: 6 findings, files read: 7 -->
