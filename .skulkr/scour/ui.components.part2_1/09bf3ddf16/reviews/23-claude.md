## A canceled edit on a color `ColorField` cannot read sends black to `onInput` instead of the starting color
- where: packages/ui/src/components/ColorField/ColorField.tsx:114 (ColorField, `preview`)
- scenario: `value="var(--accent)"` or `"lab(50 40 30)"` with `alpha` and a live `onInput`. Drag the opacity slider and press Escape, or drag a pick and unmount. The cancel's putback arrives as `#000000ff`. `readHex8(from)` is null and `readHex8(next)` is not, so the "same color, send it as written" test fails and `onInput('#000000ff')` goes out before `onCancel`. An owner that previews by writing its state is left holding black and has lost its color. `onCancel` is documented as following "after `onInput` got its starting color back".
- evidence: read
- severity: medium
- size: line
- cause: the start is compared through `readHex8` (null when unreadable) while the edit ran over `hex8Of`'s black stand-in
- confidence: sure

## An unreadable color is edited as real black: opacity writes black over it, and picking black is dropped
- where: packages/ui/src/components/ColorField/ColorField.tsx:104 (ColorField, `alphaLocked`; also `placeholder` at :134)
- scenario: `value="var(--accent)"`, `alpha`. Moving only the opacity slider to 50% commits `#00000080`, replacing the color with translucent black. That is the "commit a value composed against the placeholder black" which `mixed` and `unset` lock the slider to prevent. The chip is not told that the black is a stand-in either, so a pick that moves and ends on black counts as unchanged and reports `onCancel` rather than committing `#000000`. An unreadable value should be a placeholder, as `mixed` and `unset` are.
- evidence: read
- severity: medium
- size: function
- cause: the black fallback for an unreadable value is not treated as a placeholder
- confidence: sure

## `ColorField` ignores the `Field` around it: no name, description, error or label target
- where: packages/ui/src/components/ColorField/ColorField.tsx:122 (ColorField)
- scenario: `<Field label="Fill" description="Used for new shapes" error="Too light"><ColorField value={c} onChange={setC} /></Field>`. `Field` says the one control in it "takes its name, description and error from the field", but `ColorField` never calls `useFieldControl`. The swatch is announced as "Color", carries no `aria-describedby`, and the field's label focuses nothing. With `alpha`, the nested `InlineRange` does read the field, so the description and error land on the opacity slider alone. `ColorFieldProps` has no `aria-labelledby` or `aria-describedby` to work around it, and `Properties/ColorControls.tsx` can forward only the id, so a property row's description and error miss the swatch as well.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorField.tsx, packages/ui/src/components/Properties/ColorControls.tsx
- size: function
- cause: missing `useFieldControl`
- confidence: sure

## `ColorModeControl`'s default `aria-label` overrides the label of a `Field` around it
- where: packages/ui/src/components/ColorModeControl/ColorModeControl.tsx:40 (ColorModeControl)
- scenario: `<Field label="Appearance"><ColorModeControl value={mode} onChange={setMode} /></Field>`. `SegmentedBar` takes a surrounding field's name only when it has no `aria-label`, and this wrapper always passes one (`'Color mode'`). The group is therefore announced as "Color mode" rather than "Appearance", and it does not take the field's id, so the visible label points at nothing. A bare `SegmentedBar` in the same place is named by the field. The default should apply only when no field names the control.
- evidence: read
- severity: low
- size: line
- cause: unconditional default name
- confidence: sure

## `ComboBox` accepts React Aria's `items` and `defaultItems` and draws none of them
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:55 (ComboBoxProps)
- scenario: `<ComboBox label="Color" items={rows} />` or `defaultItems={rows}` typechecks, because the `Omit` leaves both props in. React Aria draws items only through a render-function child, which `children?: ReactNode` refuses, and the listbox is given `rows ?? children`, where `rows` comes from `options` alone. The items never appear and nothing says so. The type should omit both props.
- evidence: read
- severity: low
- size: design
- cause: props that need a render function are left in the wrapper's type
- confidence: likely

## An owner writing black over a mixed or unset field mid-pick is not noticed, so the draft wins
- where: packages/ui/src/components/ColorField/ColorField.tsx:87 (ColorField, `pickDraft.over`)
- scenario: a commit-only field (no `onInput`) is `mixed`. The user ticks red in the picker, so the draft records `over: '#000000'`, the placeholder. The owner then writes a real `value="#000000"` with `mixed` off, as from an undo or a collaborator. `rgb6` is still `#000000`, so the draft survives, the chip keeps showing red, and closing the picker commits red over the owner's write. Any color but black drops the draft, as the comment above it promises ("once the owner writes another, the owner's wins").
- evidence: read
- severity: low
- size: function
- cause: the draft is keyed on the placeholder's hex, not on whether the field was a placeholder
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
