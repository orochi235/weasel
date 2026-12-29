## A pending pick can overwrite a replacement CSS color on cancel
- where: packages/ui/src/components/ColorField/ColorField.tsx:138 (cancel)
- scenario: Mount an alpha-enabled field with `value="var(--fill)"` and an `onInput` handler. Preview a picker color, then have the owner replace the value with `var(--stroke)` while the picker is open. Disable the field to cancel the pick. The draft checks see the same placeholder and black fallback, and cancellation sends the old `var(--fill)` to the latest owner. The owner's replacement should survive the cancellation.
- evidence: read
- severity: medium
- size: function
- cause: fallback equality loses the identity of the held CSS color
- confidence: sure

## Canceling an opacity drag after the color becomes mixed previews black
- where: packages/ui/src/components/ColorField/ColorField.tsx:218 (ColorField)
- scenario: Start an opacity drag on a red field with live preview, then let the owner re-render the same field with `mixed` and no `value`, as when the edited selection changes. The new placeholder disables the slider and triggers its rollback. The live rollback handler combines the original opacity with the new placeholder RGB and sends a black color through `onInput`. The rollback should never set a color from the placeholder.
- evidence: read
- severity: medium
- size: function
- cause: opacity rollback uses current placeholder RGB
- confidence: sure

## Replacing options can undo a controlled input clear
- where: packages/ui/src/components/ComboBox/comboBoxFrame.tsx:68 (ComboBoxFrame)
- scenario: With the input blurred, a parent retains `selectedKey="r"` but clears its controlled `inputValue` to start a fresh search and replaces the options with an empty list. If the previous list contained Red, the layout effect calls `state.setInputValue("Red")`, calling the parent's `onInputChange` and undoing the clear for a normal setter-backed controlled input. The explicit empty input should be respected.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: function
- cause: fallback cannot distinguish a controlled clear from missing row text
- confidence: sure

## A fit-width combo box clips a retained selection when async rows shrink
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:213 (ComboBox)
- scenario: In a `width="fit"` combo box with dynamic options and a selected long label, replace the options with an empty list while the selected key stays the same. The frame restores the last known label, but the width is still measured solely from current rows and any placeholder. With no placeholder the input cell collapses, cutting off the retained selection. The sizer should include the selection the input still displays.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ComboBox/comboBoxFrame.tsx
- size: function
- cause: sizing and displayed selection read different sources
- confidence: sure

## An unbroken disabled reason can overlap the palette's shortcut chips
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:93 (.reason)
- scenario: Use the documented `reasonLabels` override to include a long document name or URL in a disabled action's reason, and view the action with its shortcut in the palette on a narrow screen. The reason box is capped at half the row, but the text can overflow that box into neighboring content because it has no break rule for long tokens. The reason should wrap within its allotted width.
- evidence: read
- severity: low
- size: line
- cause: box width cap without a long-token wrapping rule
- confidence: sure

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
