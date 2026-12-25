## A Flower section can promote its Flow control into the heading
- where: packages/labkit/src/config/stutter.ts:27 (grownFrom)
- scenario: A section named Flower whose first row is a Flow toggle is classified as a repeated heading because flower is flow plus er. The heading-control selection lifts the toggle and removes its distinct Flow label.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/stutter.ts
- size: design
- cause: suffix matching treats distinct words as inflections
- confidence: sure

## Plurals ending in ies miss heading promotion
- where: packages/labkit/src/config/stutter.ts:27 (grownFrom)
- scenario: A Copies section whose first row is a Copy toggle keeps the repeated label as a separate row. The detector recognizes regular plural suffixes but never tests the spelling change from y to ies.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/stutter.ts
- size: function
- cause: missing plural stem transformation
- confidence: sure

## Indexed config paths lose their value type
- where: packages/labkit/src/config/types.ts:353 (ConfigKeyNamed)
- scenario: For config typed as { weights: Record<string, number> }, ConfigPath permits weights.left, but ValueAtPath returns unknown. The string index key fails the test that it extends the literal left, so a typed path writer accepts a string for a numeric weight.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/types.ts
- size: line
- cause: index key assignability checked in the wrong direction
- confidence: sure

## A nested path present in one variant loses its value type
- where: packages/labkit/src/config/types.ts:362 (ValueAtPathIn)
- scenario: For { settings: { width: number } } | { settings: { label: string } }, settings.width should resolve to number. The recursive lookup of width in the second variant returns unknown, which absorbs number in the union and allows an invalid write.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/types.ts
- size: function
- cause: recursive lookup applies the unknown fallback before all variants are considered
- confidence: sure

## Export places a section ahead of loose controls that the panel draws first
- where: packages/labkit/src/config/toPrefs.ts:123 (membersOf)
- scenario: Declare a Width control in a Size section, then a loose Preview toggle. ControlPanel draws Preview before Size. The exported PrefSection inserts Size at the first Width encounter and Preview after it, so the prefs schema opens with the opposite order.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/toPrefs.ts
- size: function
- cause: export follows declaration order while the panel emits loose rows before sections
- confidence: sure

## Compound dialogs ignore functional disable conditions as drafts change
- where: packages/labkit/src/config/visible.ts:176 (conditionedLeaf)
- scenario: Give an object row a function-valued enableIf that checks a field of that object. Open its dialog while the predicate holds, then change the field in the draft so the predicate fails. CompoundControl supplies the draft config, but conditionedLeaf reads only declarative conditions, so the dialog's fields remain editable even though the row and its subtree should be disabled under those values.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/visible.ts
- size: function
- cause: dialog conditioning omits the functional enable pass used for row status
- confidence: sure

## Files read

packages/labkit/src/config/storedDefault.ts
packages/labkit/src/config/stutter.ts
packages/labkit/src/config/toPrefs.ts
packages/labkit/src/config/types.ts
packages/labkit/src/config/useConfigSchema.ts
packages/labkit/src/config/useResolvedConfig.ts
packages/labkit/src/config/visible.ts

<!-- done: 6 findings, files read: 7 -->
