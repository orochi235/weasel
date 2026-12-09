## Unmounting ColorField during a color pick leaves the live preview applied
- where: packages/ui/src/components/ColorField/ColorField.tsx:109 (ColorField)
- scenario: A host applies onInput as a temporary preview, then hides the inspector or switches selections while a native picker draft is active → removing a focused element need not dispatch blur, and the change listener is removed at cleanup, so the draft disappears without a commit, restoring the original color, or calling onCancel to release the preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: picker draft has no teardown path
- confidence: sure

## A read-only color chip is announced as editable
- where: packages/ui/src/components/ColorField/ColorField.tsx:93 (ColorField)
- scenario: Tab to a ColorField with readOnly set and no reason string → the native color input retains editable semantics even though ColorChip prevents opening it and ignores its input. Assistive technology should be told the edit is unavailable.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: readonly semantics suppressed without substituting disabled semantics
- confidence: sure

## Picker close listener stays on an old input when the hook's ref target changes
- where: packages/ui/src/components/ColorField/usePickerClose.ts:15 (usePickerClose)
- scenario: A caller renders a keyed replacement color input with the same hook instance and attaches the returned ref → native change on the replacement never calls onClose and the old element retains the listener until hook teardown. The listener should follow the attached input.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: effect keyed on stable latest-callback ref instead of input identity
- confidence: sure

## ComboBox silently drops a supplied React Aria defaultFilter
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:145 (ComboBox)
- scenario: Pass defaultFilter={(label, query) => label.startsWith(query)} with Red and Green, leaving the kit's filter prop unset, then type "re" → the wrapper spreads the caller's predicate and then overwrites it with undefined, so Green appears under the built-in contains filter. The accepted predicate should be used.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: wrapper default overwrites inherited prop
- confidence: sure

## A failed load can be hidden by an empty collection
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:146 (ComboBox)
- scenario: A consumer sets allowsEmptyCollection={false} to hide ordinary zero-result popovers, then a request fails with options=[] and a loadError → the explicit false wins, so React Aria keeps the empty popup closed and the failure has no visible or announced alert. The loadError contract promises an open popup to show the error in this state.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: empty-state override takes precedence over error visibility
- confidence: sure

## The fit-width loading spinner covers RTL input text
- where: packages/ui/src/components/ComboBox/ComboBox.module.css:115 (fit-width loading input)
- scenario: In a right-to-left toolbar, put enough text in a width="fit" input and set loading → grid justify-self:end puts the spinner on the left, but padding-right reserves its space on the right. The loading text and spinner can overlap at the left edge where space should be reserved.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: physical padding and margin paired with logical alignment
- confidence: sure

## Changing ColorField to read-only mid-pick still allows a commit
- where: packages/ui/src/components/ColorField/ColorField.tsx:113 (ColorField)
- scenario: Start picking red, then let the host switch the field to readOnly while the native chooser is open, for example when a collaborative edit lock arrives → the input stops accepting new ticks, but closing it commits the held red draft anyway. A held field should discard the pending change and end its preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: refusal checked for opening and input but omitted at settlement
- confidence: sure

## Echoing a mixed color preview can make the commit overwrite opacity
- where: packages/ui/src/components/ColorField/ColorField.tsx:87 (ColorField)
- scenario: Select two objects with different colors and opacity, and feed ColorField the selection's current RGB as the host applies RGB-only previews. The first picker tick emits six digits and the host now sees a shared RGB, so it clears mixed and returns that RGB as value. Closing the picker then emits eight digits ending in ff because the field uses the latest props. A host that treats eight digits as an opacity write can make both objects opaque even though the gesture only touched the color chip.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: color-only gesture inferred from current props at each notification
- confidence: sure

## The fit-width ComboBox story overflows a narrow preview
- where: packages/ui/src/components/ComboBox/ComboBox.stories.module.css:5 (.rows)
- scenario: Open FitWidth in a 360px preview pane → the outer container remains 480px wide and its trailing content can extend off-screen. The demonstration rows should size within the available preview width.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: fixed width without a container cap
- confidence: sure

## Long disabled reasons can hide the command name and shortcut
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:81 (.reason)
- scenario: Give a disabled command a sentence-length reason using reasonLabels and open the palette on a phone-sized viewport → the reason and shortcuts refuse to shrink, so the command label can collapse to zero width and the remaining row can overflow the clipped dialog body. The command name and its reason should remain visible.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unbounded reason competes with the only shrinkable row cell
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
<!-- done: 10 findings, files read: 15 -->
