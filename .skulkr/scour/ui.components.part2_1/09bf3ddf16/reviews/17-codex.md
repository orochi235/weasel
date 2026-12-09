## A pending color pick can commit after the field becomes read-only
- where: packages/ui/src/components/ColorField/ColorField.tsx:113 (ColorField)
- scenario: Start a pick and move from red to green, then let an asynchronous update set readOnly before closing the picker. The chip refuses further input, but its native change or blur still flushes the held green draft through the field's onChange. A held field should drop the pending write.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: picker commit bypasses the input hold guard
- confidence: sure

## The color conversion comment incorrectly lists OKLCH as falling back to black
- where: packages/ui/src/components/ColorField/ColorField.tsx:49 (hex8Of)
- scenario: Pass oklch(70% 0.15 30) as the field value. The comment says OKLCH cannot be read and falls back to black, but parseColor converts OKLCH to sRGB and the field displays that converted color.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale parser example
- confidence: sure

## The wrapper discards React Aria's defaultFilter prop
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:145 (ComboBox)
- scenario: Pass defaultFilter={(label, query) => label.startsWith(query)} with the options Red and Green. The public type accepts the React Aria prop, but typing "e" still shows both options because the wrapper overwrites the supplied predicate with undefined and uses the built-in substring filter.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: explicit prop overwrites the inherited filter
- confidence: sure

## The fit-width loading spinner overlaps the text in right-to-left layouts
- where: packages/ui/src/components/ComboBox/ComboBox.module.css:115 (.fit .frame input[aria-busy='true'])
- scenario: Put a fit-width loading ComboBox with an Arabic option label in a dir="rtl" container. The grid aligns the spinner at the left edge of the input cell, but the input reserves spinner space on its right. A label filling the cell can run under the spinner.
- evidence: read
- severity: low
- fix:
- size: line
- cause: logical spinner alignment paired with physical padding
- confidence: sure

## An explicit empty-collection setting hides asynchronous errors
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:146 (ComboBox)
- scenario: Use allowsEmptyCollection={false} to suppress empty suggestions and then render with loadError set and no options after a failed request. The false override prevents the empty popup from opening, so its alert cannot show, although the loadError contract says the popup stays open on an empty collection.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty-collection override takes precedence over error visibility
- confidence: sure

## Number and string option keys can collide during reconciliation
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:181 (ComboBox)
- scenario: Use options with values 1 and "1" from a mixed numeric/string catalog, then replace or reorder the results. Both siblings get the React key "1" even though their collection ids are distinct. React warns about duplicate keys and can omit or duplicate rows during updates.
- evidence: read
- severity: low
- fix:
- size: line
- cause: string conversion erases the key's type
- confidence: sure

## The Open command palette story starts with no commands
- where: packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx:34 (Demo)
- scenario: Load the Open story directly. CommandPalette snapshots the registry during its first render, before the sibling RegisterActions effects register the four actions. The open palette keeps the empty snapshot and shows "No matching actions." Closing and reopening it finally shows the sample commands.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial open precedes effect-based action registration
- confidence: sure

## Long disabled reasons can consume the entire command row
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:81 (.reason)
- scenario: On a phone-width palette, show a disabled action with the reason "Select at least two unlocked shapes on the same layer" and a shortcut. The reason keeps its intrinsic width and the shortcut also refuses to shrink. The command label collapses and content extends outside the row, making the command hard to identify.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbounded nonshrinking reason alongside a shrinking label
- confidence: sure

## The FitWidth comparison overflows narrow story previews
- where: packages/ui/src/components/ComboBox/ComboBox.stories.module.css:5 (.rows)
- scenario: Open the FitWidth story in a 375px-wide viewport or narrow preview pane. The comparison remains 480px wide and the fill control sizes to that fixed parent. The row ends can require horizontal scrolling instead of showing how the two controls share the available space.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed comparison width without a container cap
- confidence: sure

## Files read

packages/ui/src/components/ColorField/ColorField.tsx
packages/ui/src/components/ColorField/index.ts
packages/ui/src/components/ColorField/usePickerClose.ts
packages/ui/src/components/ColorModeControl/ColorModeControl.stories.module.css
packages/ui/src/components/ColorModeControl/ColorModeControl.stories.tsx
packages/ui/src/components/ColorModeControl/ColorModeControl.tsx
packages/ui/src/components/ColorModeControl/colorModes.ts
packages/ui/src/components/ColorModeControl/index.ts
packages/ui/src/components/ComboBox/ComboBox.module.css
packages/ui/src/components/ComboBox/ComboBox.stories.module.css
packages/ui/src/components/ComboBox/ComboBox.stories.tsx
packages/ui/src/components/ComboBox/ComboBox.tsx
packages/ui/src/components/ComboBox/index.ts
packages/ui/src/components/CommandPalette/CommandPalette.module.css
packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx

<!-- done: 9 findings, files read: 15 -->
