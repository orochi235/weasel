## Dotted field keys can collide with section status paths

- where: packages/prefs-kernel/src/helpers.ts:58 (refuseSectionMark)
- scenario: In object preference `brush`, declare an object field `stroke` with a section `advanced`, and a sibling field keyed `stroke.#advanced`. The dotted key passes validation. Both nodes are recorded as `brush.stroke.#advanced`, so disabling the section marks the sibling field's path disabled as well. The marker should reserve every segment in dotted field keys.
- evidence: read
- severity: low
- fix:
- size: line
- cause: section marker checked only at the start of the whole key
- confidence: sure

## An unescaped map path skips intermediate keys that exist

- where: packages/prefs-kernel/src/holding.ts:110 (prefEntrySplits)
- scenario: A map item declares both `active` and `office.active`. The map holds `us.east` with a true `office.active` field. Reading `presets.us.east.office.active` tries the missing keys `us.east.office` and `us`, then returns undefined. The resolver should try `us.east` between those candidates and read its field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: candidate enumeration keeps only the longest and shortest splits
- confidence: sure

## A map key ending in a backslash cannot be followed by an item field

- where: packages/prefs-kernel/src/holding.ts:124 (prefEntryStep)
- scenario: A presets map uses folder paths as keys, including a Windows root such as `C:\`, with an object item containing `active`. Appending the separator and field to the escaped key yields `presets.C:\.active`. The reader treats that dot as part of key `C:.active` and finds no entry. A literal backslash at the end of the key needs a spelling that preserves the separator.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/statusAt.ts
- size: design
- cause: map path grammar escapes dots without a representation for a literal trailing backslash before a separator
- confidence: sure

## A map key ending in a dot gains a phantom empty path step

- where: packages/prefs-kernel/src/holding.ts:121 (prefPathSteps)
- scenario: With an object item at map key `office.`, the escaped field path `presets.office\..active` should have three steps. The regex consumes the escaped dot as part of the key, then emits an empty step before the separator because it sees a dot on either side. The status path matcher compares the empty step with `active` when matching `presets.*.active`, so it misses the switch field the condition reads.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty-step lookbehind counts escaped dots as separators
- confidence: sure

## A map condition can decode the selected entry with another entry's field

- where: packages/prefs-kernel/src/holding.ts:94 (insideLeaf)
- scenario: A map of unions has one variant declaring an encoded `active` field, another declaring an encoded `east.active` field, and a third declaring neither. Store `office.east` in the third variant with no `active`, and `office` in the variant holding `east.active`. For `presets.office.east.active`, the value reader picks the present `office.east` key and returns undefined. The leaf resolver discards that key's inactive variant candidates and matches the shorter `office` key instead. If its encoding reads undefined as true, the judge reports that the missing value is true. The selected entry must also constrain which leaf can decode the value.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/shown.ts, packages/prefs-kernel/src/judge.ts
- size: design
- cause: map value and decoder independently resolve ambiguous entry paths
- confidence: sure

## Entry conditions decode a displayed default as stored data with a plain reader

- where: packages/prefs-kernel/src/judge.ts:194 (shownValue)
- scenario: A list item object has an unset encoded boolean whose display default is true and whose encoding returns true for undefined or the stored string `on`. A condition `{ from: 'item', path: 'enabled', is: true }` should hold for an empty item. With a plain stored-value reader, as used by `selectionJudge`, the item reader substitutes true and the decoder returns false. Wrapping the same root values in `prefReader` makes the same item condition hold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stored-form handling for item data depends on the root reader's identity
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
