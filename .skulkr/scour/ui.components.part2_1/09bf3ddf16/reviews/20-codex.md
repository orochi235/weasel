## A mixed color pick can acquire an explicit alpha during live preview
- where: packages/ui/src/components/ColorField/ColorField.tsx:87 (ColorField)
- scenario: Edit a mixed field with the opacity slider enabled. The first picker input emits `#336699`. A controlled parent previews that RGB on targets with different opacities and rerenders with `mixed={false}` and a representative value of `#33669980`. Closing the picker now commits `#33669980`, allowing the representative alpha to overwrite every target's opacity. The RGB-only pick should keep each target's opacity for the entire gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pick composition reads the current mixed prop instead of capturing the gesture's starting mode
- confidence: sure

## ColorField's conversion comment incorrectly says OKLCH turns black
- where: packages/ui/src/components/ColorField/ColorField.tsx:49 (hex8Of)
- scenario: A caller following the comment expects `oklch(60% 0.2 30)` to display black. The paint parser explicitly supports OKLCH and returns its sRGB conversion, which the field displays. The comment should describe that supported behavior.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale unsupported-format example
- confidence: sure

## Resetting a form reports its default ComboBox option as a user pick
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:152 (ComboBox)
- scenario: Put a ComboBox with `defaultSelectedKey="r"` and an `onCommit` that adds the chosen item to a list in a form. Pick Green, then use the form's Reset button. React Aria's reset handler calls `state.setValue` with Red, which invokes `onSelectionChange` outside the revert guard. The wrapper adds Red to the list even though the user only reset the form.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: every unguarded selection notification is treated as a user pick
- confidence: sure

## Safari's composition-ending Enter can still select a highlighted option
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:232 (ComboBoxFrame)
- scenario: Leave an option highlighted while an IME composition ends with Safari's Enter event carrying `keyCode === 229` and `isComposing === false`. The capture handler recognizes the IME event but lets it reach React Aria. Its Enter handler checks `isComposing` only and commits the highlighted option, firing the wrapper's option callback while the user is accepting composed text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the IME guard skips the wrapper's handler but leaves the delegated commit active
- confidence: sure

## Modified or repeated Enter can emit a ComboBox commit React Aria skipped
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:238 (ComboBoxFrame)
- scenario: Type custom text with no highlighted option and press Ctrl+Enter, such as for a surrounding form's send shortcut, or hold Enter after the menu closes. The capture handler calls `onCommitText` on modified or repeated events. React Aria's unmodified Enter shortcut ignores those events, so the wrapper can run an application action or submit the same text repeatedly even though the control did not commit it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capture handler matches the key without the delegate's modifier and repeat checks
- confidence: sure

## ComboBox repick fallback reports an option commit for an action row
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:248 (ComboBoxFrame)
- scenario: Supply an explicit ComboBoxItem with `onAction`, make its key the default selection, then open the popup and press Enter on that row. React Aria runs the row's action and closes without selecting it. The wrapper still runs its repick fallback because the key was already selected and React Aria emitted no selection notification.
- evidence: read
- severity: low
- fix:
- size: function
- cause: repick fallback assumes every highlighted selected row is a selection target
- confidence: likely

## The inherited defaultFilter prop has no effect on ComboBox
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:145 (ComboBox)
- scenario: Pass the supported React Aria prop `defaultFilter={(text) => text.startsWith('B')}` and type `e` into a Red/Blue ComboBox. The wrapper overwrites the supplied function with undefined, so React Aria shows both Red and Blue using its contains filter. With no explicit wrapper filter, the supplied predicate should still run.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the default wrapper filter overwrites the forwarded predicate
- confidence: sure

## An explicit empty-collection preference can hide the load error
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:146 (ComboBox)
- scenario: Set `allowsEmptyCollection={false}` to suppress empty results in ordinary use, then supply `options={[]}` and a failed `loadError`. The advertised error message is inside a popover React Aria will refuse to open, because the false override wins even when a failure needs to be shown.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ordinary empty-list setting takes precedence over the error state
- confidence: sure

## Fit-width ComboBox renders section items outside their collection and throws
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:168 (ComboBox)
- scenario: Use `width="fit"` with explicit `ListBoxSection` children containing `ComboBoxItem` rows. The same section works at the default width. The fit sizer reads the section's children as its label and renders those item elements in the frame, outside the list collection. React Aria throws that ListBoxItem cannot be rendered outside a collection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/optionLabels.tsx
- size: function
- cause: the fit measurement treats section children as label content
- confidence: sure

## A fit-width ComboBox spinner overlaps text in a right-to-left field
- where: packages/ui/src/components/ComboBox/ComboBox.module.css:115 (busy fit input rule)
- scenario: Show a loading fit-width ComboBox in an Arabic or Hebrew interface. Grid alignment places the spinner at inline-end, on the left, but the 10px spinner clearance is added to the right padding. A query or selected label reaching the left end is drawn under the spinner. The margin and text clearance should follow the same inline direction as the spinner.
- evidence: read
- severity: low
- fix:
- size: line
- cause: physical padding and margin paired with logical grid alignment
- confidence: sure

## The FitWidth ComboBox story exceeds a narrow preview
- where: packages/ui/src/components/ComboBox/ComboBox.stories.module.css:5 (rows rule)
- scenario: Open FitWidth in a 375px preview. Both comparison rows are inside a fixed 480px container with no maximum, so the preview must scroll horizontally to show its trailing content. The story should fit the available preview width on narrow screens.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed story width without a container cap
- confidence: sure

## The CommandPalette Open story starts with an empty action list
- where: packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx:34 (Demo)
- scenario: Load the Open story directly. The palette takes its opening snapshot during the initial render, while the registry is empty. RegisterActions adds its rows in effects, but the palette keeps the same opening snapshot until it closes. The initially open demo shows “No matching actions” until the user closes and reopens it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the story opens before its actions register
- confidence: sure

## A long disabled reason can push the command title out of its row
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:81 (reason rule)
- scenario: At phone width, provide a custom disabled reason such as “Select at least two unlocked objects on the same layer before grouping” on a command with a shortcut. The nonshrinking reason and shortcut take the available width before the label, which can shrink to zero. The user loses the visible command name and has to scroll sideways or loses part of the reason. The row should keep the command name readable and wrap or constrain its secondary content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the title alone absorbs width pressure from secondary content
- confidence: sure

## Unmounting ColorField during a native pick leaves its live preview applied
- where: packages/ui/src/components/ColorField/ColorField.tsx:109 (ColorField)
- scenario: A color picker tick previews a new color into a parent that remains mounted. While the picker is still active, a selection change removes the field. React does not deliver an input blur on unmount, and usePickerClose only removes the listener. The parent receives neither a restoration of the starting color nor an onCancel to close its preview transaction.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: picker preview lifecycle has no cancellation on teardown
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
<!-- done: 14 findings, files read: 15 -->
