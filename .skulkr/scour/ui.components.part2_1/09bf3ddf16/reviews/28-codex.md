## Native picker listeners stay registered after ref detach in React 18
- where: packages/ui/src/components/ColorField/usePickerClose.ts:26 (usePickerClose)
- scenario: Mount a color field on React 18, which the package peer dependency accepts, and retain its input in an integration capturing DOM elements. React calls the ref with null on detach, which the hook ignores, and never calls the returned cleanup. The detached input retains a native change listener and its finish registration after the field is gone.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: cleanup relies exclusively on React 19 ref semantics
- confidence: sure

## Explicit children can send numeric keys to a callback typed for strings
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:192 (ComboBox)
- scenario: Render <ComboBox<string> onSelectionChange={key => key?.toUpperCase()}><ComboBoxItem id={12}>Twelve</ComboBoxItem></ComboBox>. The item accepts the numeric React Aria key independently of the box's generic. Selecting it passes 12 through the cast and throws in the callback. The same mismatch reaches onCommit.
- evidence: read
- severity: medium
- size: design
- cause: the children branch has no relationship to the generic key type
- confidence: sure

## An explicit empty-collection setting defeats the documented server-filter behavior
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:178 (ComboBox)
- scenario: Give a server-ranked ComboBox filter="none", allowsEmptyCollection={false}, and emptyLabel="No parts". When a query returns an empty array, the expression gives React Aria false, so the popup closes or cannot open and the empty label is unreachable. The filter prop promises it keeps the popup open on empty server results.
- evidence: read
- severity: low
- size: line
- cause: the empty-collection override takes priority over the filter guarantee
- confidence: sure

## A cached selection label overwrites an explicitly cleared controlled input
- where: packages/ui/src/components/ComboBox/comboBoxFrame.tsx:68 (ComboBoxFrame)
- scenario: A server-backed picker shows selectedKey="3001", then its parent clears the controlled inputValue to restart the search while retaining that key and replacing options. If the new results omit 3001 and the input is unfocused, the layout effect calls onInputChange with the old label. A caller that uses onInputChange to drive its server query sends the old label instead of the intended empty query.
- evidence: read
- severity: medium
- size: function
- cause: the cached-label restore treats any empty input as lost selection text
- confidence: sure

## Fit width collapses while the selected label is still in the input
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:213 (ComboBox)
- scenario: Use width="fit" with the server-filter setup whose selected row disappears when the label becomes the new query, as in the selected-label retention test. The frame keeps the selected label in the input, but its sizer only measures the now-empty options and any placeholder. With no placeholder, the first track can shrink to padding and leave the retained selection unreadable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/comboBoxFrame.tsx
- size: function
- cause: the fit sizer measures current rows but omits the retained selected text
- confidence: sure

## The ComboBox input ref is unavailable in React 18
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:201 (ComboBox)
- scenario: On React 18, which the UI peer dependency accepts, mount a ComboBox with the documented ref and use it to focus the input. React reserves ref and does not place it in the props of this function component, so the object ref never receives the input.
- evidence: read
- severity: medium
- size: function
- cause: the public ref relies on React 19 ref-as-prop behavior
- confidence: sure

## A long matching tag can squeeze the command title out of the row
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:86 (PaletteRow)
- scenario: On a 320 px viewport, find a command by a tag such as "internationalization" on a row that also has shortcut chips. The fixed gaps, nonshrinking tag and nonshrinking shortcuts can use the entire row. The command title shrinks to zero because it alone can give up its width, and the row can overflow horizontally. The matching tag should fit while the command remains identifiable.
- evidence: read
- severity: low
- size: function
- cause: secondary row content has no width budget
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

<!-- done: 7 findings, files read: 18 -->
