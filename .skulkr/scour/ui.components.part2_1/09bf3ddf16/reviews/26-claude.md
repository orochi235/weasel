## A ComboBox held while its list is open keeps the list open, and a click on an option still selects and commits
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:186 (ComboBox)
- scenario: the user opens the list, then the control turns `readOnly` (or `disabled`, with or without a reason, or a scope around it does). React Aria's `useComboBoxState` never closes for `isReadOnly`/`isDisabled`; `useComboBox` only gates the input's keys, the button and touch. The popover stays up, and a click on a row runs `selectionManager` → `setValue` → `onSelectionChange(key)`, then `onCommit({source:'option'})`, since `onSelectionChange` here checks only `pickRef`. A held control changes its value; it should shut the list and drop the change, as `Select` does (`useSelectOpen`, `shut`). With read-only, blur does not close the list either (`shouldCloseOnBlur && !isReadOnly`).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx, packages/ui/src/components/ComboBox/ComboBox.held.test.tsx
- size: function
- cause: hold applied only to the input, not to the open list or the selection callback
- confidence: sure

## ColorField's opacity slider overwrites a color it cannot read with black
- where: packages/ui/src/components/ColorField/ColorField.tsx:116 (ColorField, `alphaLocked`)
- scenario: `<ColorField alpha value="var(--accent)" …>` (also `lab(…)`, `rgb(from …)`; `PaintInput` passes a solid's unreadable color straight through). `hex8Of` substitutes `#000000ff`, and the slider stays enabled because `alphaLocked` only considers `mixed`/`unset`. Dragging opacity to 50% emits and commits `#00000080`: the color is lost and replaced by the placeholder. That is what the `unset` and `mixed` docs say an opacity edit must not do. In the same state, picking black is taken for "closed on the color it began from", so it cancels and black cannot be chosen.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorField.tsx
- size: function
- cause: unreadable value not treated as a placeholder
- confidence: sure

## Canceling a ColorField edit of an unreadable color restores black instead of the starting value
- where: packages/ui/src/components/ColorField/ColorField.tsx:126 (preview)
- scenario: `value="var(--accent)"` with `onInput`. Pick or drag opacity, then cancel (Escape on the slider, unmount or a hold mid-pick, or a drag back to the start). The edit sends its start, `#000000` / `#000000ff`, through `preview`. `readHex8(from)` is null and never equals `readHex8(next)`, so `onInput` gets the black placeholder rather than `var(--accent)`, followed by `onCancel`. The live document is left black by a canceled edit, where the contract is that `onInput` gets its starting color back.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorField.tsx
- size: function
- cause: start value recognized by comparing parsed hex, which is null for an unreadable start
- confidence: sure

## ComboBox accepts React Aria's `items`, `defaultItems`, `value`, `defaultValue` and `onChange`, which it does not support
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:62 (ComboBoxProps)
- scenario: the type omits only the `selectedKey` family, so these props typecheck and are spread through `...rest`. `items`/`defaultItems` draw no rows, since `children` cannot be a function; and `items` beside `options` makes React Aria skip filtering (`props.items != null ? collection`), so typing no longer narrows the list and `filter` is silently ignored. `value` overrides `selectedKey` silently and is typed `Key`, not `T`. `Select` omits `value`/`defaultValue`/`onChange`/`selectionMode` and drops them at run time; ComboBox does neither.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: design
- cause: React Aria props not omitted from the wrapper's type
- confidence: sure

## A ComboBox option with a rich label and no `textValue` typechecks, but cannot be found by typing and blanks the input when chosen
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:119 (ComboBox, `rows`; ComboBoxItem)
- scenario: `options={[{ value: 'a', label: <b>Alpha</b> }]}`. `textValueOf` returns undefined, so the row's text is `''`: typing "Al" filters it out under the default `'contains'`, and picking it sets the input to `''`, so the field looks empty while `selectedKey` is `'a'`. In a combo box the text is the displayed value, so `textValue` should be required by the type where `label` is not a string or number (the `width="fit"` sizer already measures the label as though the input would show it).
- evidence: read
- severity: low
- fix: packages/ui/src/components/listOption.ts, packages/ui/src/components/ComboBox/ComboBox.tsx
- size: design
- cause: `textValue` optional for labels with no derivable text
- confidence: likely

## useColorPickBoundary.finish returns the color picked, not the one the owner applied
- where: packages/ui/src/components/ColorField/useColorPickBoundary.ts:12 (useColorPickBoundary, `onChange`)
- scenario: a `PaintInput` whose `onChange` returns a different paint from the one it was sent (the documented "return the paint actually applied when it differs", e.g. snapping to a palette). With a pick still open, the user switches kind: `finish` commits the pick, the owner applies and returns the snapped paint, but `finishing.current.value` was set to `next` and the return is ignored. The kind conversion then starts from the unsnapped color and commits it, undoing the owner's correction.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/useColorPickBoundary.ts
- size: function
- cause: the owner's returned value is ignored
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
packages/ui/src/components/ComboBox/index.ts
packages/ui/src/components/CommandPalette/CommandPalette.module.css
packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx

<!-- done: 6 findings, files read: 17 -->
