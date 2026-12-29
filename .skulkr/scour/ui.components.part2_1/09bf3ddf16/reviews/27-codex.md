## Native picker listeners survive ref detachment under React 18
- where: packages/ui/src/components/ColorField/usePickerClose.ts:22 (usePickerClose)
- scenario: Mount a color input under React 18, which the UI package declares supported, then detach or replace its ref. React 18 calls the callback with null and ignores the cleanup returned on attachment. The null branch leaves both the native change listener and the WeakMap registration attached to the old input. Ref detachment should unregister both so an old input retained by a caller can no longer invoke the callback.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: cleanup relies on React 19 callback ref returns
- confidence: sure

## A new unreadable color leaves the previous color's pick draft visible
- where: packages/ui/src/components/ColorField/ColorField.tsx:96 (ColorField)
- scenario: Start a native pick over `var(--first)` and preview red without writing it back. While the picker is open, the owner replaces the value with `var(--second)`. Both values normalize to the same black placeholder, so the previous red pick stays visible and the opacity slider stays enabled. Closing the picker can then commit that old draft over the replacement. The owner's replacement should invalidate the draft and restore the placeholder presentation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft ownership compares fallback RGB and a placeholder bit
- confidence: sure

## Missing-row recovery rewrites an explicitly cleared controlled input
- where: packages/ui/src/components/ComboBox/comboBoxFrame.tsx:67 (ComboBoxFrame)
- scenario: A remote part picker controls both `selectedKey` and `inputValue`. Select a part, then let a new result set omit it. While the input is unfocused, clear the search text in the owner while keeping the part selected. The layout effect calls `onInputChange` with the cached label, restoring it and potentially restarting the previous search. An explicit controlled empty string should remain empty.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: function
- cause: fallback treats every empty input as a React Aria reset
- confidence: sure

## Explicit rows can return keys outside the callback's declared type
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:192 (ComboBox)
- scenario: Use the documented explicit children form with a numeric part ID, such as `<ComboBoxItem id={3001}>Brick</ComboBoxItem>`, and a plain `ComboBox` whose selection handler calls `key?.trim()`. This typechecks because the parent defaults to string and its children are untyped React nodes. Picking the part sends the numeric key to the handler and throws. The children form should declare callbacks that accept the keys its rows can supply.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: explicit children do not constrain the asserted key type
- confidence: sure

## Long command shortcut text can push the command label out of its row
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:102 (ShortcutChips)
- scenario: Open the palette on a narrow phone with a command whose declared shortcut is a full sequence such as “Ctrl+K Ctrl+Shift+P Ctrl+Enter”. The nonshrinking shortcut group can take the row's available width, collapsing the command label and overflowing the visible list. The command and its shortcut should remain readable within the palette.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the shortcut group has no responsive width or wrapping rule for its contents
- confidence: likely

## Files read

packages/ui/src/components/ColorField/ColorField.tsx
packages/ui/src/components/ColorField/index.ts
packages/ui/src/components/ColorField/readHex8.ts
packages/ui/src/components/ColorField/useColorPickBoundary.ts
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
packages/ui/src/components/ComboBox/comboBoxFrame.tsx
packages/ui/src/components/ComboBox/index.ts
packages/ui/src/components/CommandPalette/CommandPalette.module.css
packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx

<!-- done: 5 findings, files read: 18 -->
