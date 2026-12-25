## A ComboBox disabled or made read-only while its list is open keeps the list open and still takes a pick
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:169 (ComboBox)
- scenario: open the list, then re-render with `readOnly`, `disabled`, or `disabled disabledReason="…"` and click an option → the popover is still open, the click selects the row, and `onSelectionChange` and `onCommit({ source: 'option' })` both fire on a held control. It should close and drop the change, as `Select` does (`shut` in Select.tsx:172, tested in Select.shut.test.tsx).
- evidence: read. React Aria's combobox state never consults `isReadOnly`/`isDisabled` in `select`/`setValue` (`SelectionManager.canSelectItem` looks only at the item), and does not close on either. `held` here guards only `onKeyDownCapture`; `onSelectionChange` at line 169 has no guard. While read-only, React Aria also stops handling Escape and does not close on blur, so the list is stuck open to the keyboard.
- severity: medium
- size: function
- cause: hold checked only on the key path, not on the selection callback or the open state
- confidence: sure

## Leaving a ComboBox blanks its text while the selection stays, when the selected option is no longer in `options`
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:160 (ComboBox)
- scenario: `filter="none"` with `useAsyncOptions` (controlled `inputValue`, uncontrolled `selectedKey`, no `allowsCustomValue`) and a server that searches by code only. Pick "3001 — Brick 2 x 4": the label goes into the input, comes back as the next query, and the server answers `[]`. Tab or click away → the input becomes empty, though key `3001` is still selected and still submitted with the form. The same happens after typing a different query over a selection and blurring. The selected option's text should be put back.
- evidence: read. On blur React Aria's `commitValue` → `commitSelection` → `resetInputValue` writes `collection.getItem(selectedKey)?.textValue ?? ''`; the row is gone from the collection, so it writes `''`, and sets `lastValue` with it so the "input cleared" branch never nulls the key. The story's own `load` works around this by also matching on the label (ComboBox.stories.tsx, "A pick puts the label in the input, and that text comes back as the next query").
- severity: medium
- size: function
- cause: the selected option's text is not kept once a replaced `options` list drops it
- confidence: likely

## A ComboBox's load error is drawn with no background, over whatever is behind the popover
- where: packages/ui/src/components/ComboBox/ComboBox.module.css:64 (.error)
- scenario: `loadError` set with the list open → the "Couldn't load options" row is a sibling above the `RACListBox`, inside a popover that paints nothing, so red text sits directly on the page content under it, with the bordered list panel below. It should be inside the popover's surface.
- evidence: read. The surface (background, border, shadow) is composed only by `listbox.module.css` `.list`; `.popover` in ComboBox.module.css sets only `min-width` and `outline`, `Popover` adds no chrome of its own, and `.error` sets only padding, color and font size.
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.module.css, packages/ui/src/components/ComboBox/ComboBox.tsx
- size: function
- cause: the error row is outside the element that wears the popover surface
- confidence: sure

## ComboBox's type accepts React Aria's `items` and `defaultItems`, which draw nothing, and `items` turns filtering off
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:58 (ComboBoxProps)
- scenario: `<ComboBox label="Color" items={rows} />` type-checks and shows an empty list, since `children` is narrowed to `ReactNode` and so the render function `items` needs cannot be given. `<ComboBox options={OPTIONS} items={rows} />` also type-checks, and typing no longer filters the options.
- evidence: read. The `Omit` leaves `items`/`defaultItems` in and `...rest` forwards them; `useComboBoxState` skips the filter whenever `props.items != null`.
- severity: low
- size: design
- cause: inherited props not omitted from the narrowed type
- confidence: sure

## Canceling an edit of a color ColorField cannot read sends black instead of the color it began from
- where: packages/ui/src/components/ColorField/ColorField.tsx:122 (preview)
- scenario: `value="var(--accent)"` (or `lab(…)`, `rgb(from …)`) with `onInput` wired. Drag the opacity slider and press Escape, or pick a color and drag back to the start or unmount mid-pick → the owner has stored the preview, then receives `onInput('#000000…')` followed by `onCancel`, so it is left holding black. It should get its own string back, which is what the `start` ref is for.
- evidence: read. `preview` returns `from` only when `readHex8(from) === readHex8(next)`; for an unreadable `from` the left side is null and the putback's hex is not, so the placeholder `#000000` is sent.
- severity: medium
- size: function
- cause: the start is recognized by parsed color, which an unreadable start does not have
- confidence: sure

## Moving the opacity of a color ColorField cannot read overwrites it with black
- where: packages/ui/src/components/ColorField/ColorField.tsx:109 (alphaLocked)
- scenario: `<ColorField alpha value="var(--accent)" …>`: the chip shows the placeholder black and the slider is live; dragging it to 50% commits `#00000080`. An alpha-only edit has written the placeholder as a color, exactly what the slider is locked to prevent on a `mixed` or `unset` field. It should be locked until a color is picked.
- evidence: read. `hex8Of` falls back to `#000000ff` when `readHex8` returns null, `alphaLocked` tests only `mixed || unset`, and `compose(visibleRgb, a01)` then uses that black.
- severity: medium
- size: line
- cause: unreadable value not treated as a placeholder
- confidence: sure

## ColorField lets `value` be omitted without `mixed` or `unset`, and then edits a black nobody set
- where: packages/ui/src/components/ColorField/ColorField.tsx:18 (ColorFieldProps)
- scenario: `<ColorField alpha value={maybeColor} onChange={…} />` with `maybeColor` undefined type-checks, draws a definite black swatch and a live slider; moving the slider commits `#000000xx`, and picking black commits nothing because it counts as unchanged. The type should require `value` unless `mixed` or `unset` is set.
- evidence: read. `value?: string` stands beside independent `mixed?`/`unset?` flags, and `hex8Of(value ?? '#000000')` supplies the black.
- severity: low
- size: design
- cause: variants modeled as independent optional fields
- confidence: sure

## A ColorField inside a Field takes neither the field's name nor its description or error, and the field's label points at nothing
- where: packages/ui/src/components/ColorField/ColorField.tsx:135 (ColorField)
- scenario: `<Field label="Fill" error="Too light"><ColorField value="#fff" onChange={…} /></Field>` → the color input is announced as "Color", with no description and no invalid state, and clicking the "Fill" label focuses nothing, since its `for` names an id no element carries. With `alpha`, the opacity slider instead takes the field's description and error and the label is a plain span. Every other single-value control here takes all of them from its `Field`.
- evidence: read. ColorField reads only native `<label>`s through `useNativeLabel` and never calls `useFieldControl`; `Field` hands its id through `FieldScope` and draws `htmlFor={target}` with that id as the fallback. The inner `InlineRange` does call `useFieldControl`, with its own `aria-label`, so it claims the label for null and takes the rest.
- severity: medium
- size: function
- cause: missing `useFieldControl`, and no `FieldScope` cleared around the slider
- confidence: sure

## ColorModeControl's default name overrides the label of the Field around it
- where: packages/ui/src/components/ColorModeControl/ColorModeControl.tsx:38 (ColorModeControl)
- scenario: `<Field label="Appearance"><ColorModeControl … /></Field>` → the radiogroup is announced as "Color mode", not "Appearance", though `SegmentedBar` takes a `Field`'s name when given none. The default should apply only with no field naming it.
- evidence: read. `'aria-label'` defaults to `'Color mode'` and is always passed on, so `useFieldControl` in SegmentedBar counts the bar as self-named and drops the field's label.
- severity: low
- size: line
- cause: default `aria-label` applied before the field is consulted
- confidence: sure

## Finishing a pick at a boundary hands back the picked paint, not the one the owner applied
- where: packages/ui/src/components/ColorField/useColorPickBoundary.ts:12 (useColorPickBoundary)
- scenario: a `PaintInput` whose `onChange` returns a snapped paint (its documented contract: "Return the paint actually applied when it differs"), switched to a gradient while a pick is still open → `finish` commits the pick, the owner applies the snapped color, but the gradient is converted from the raw picked color, so the snap is lost.
- evidence: read. `onChange` stores `next` in `finishing.current.value` and returns the owner's result without reading it; `PaintInput.switchKind` converts from what `finish` returns. Reached only when the switch happens without the input's blur having committed the pick first.
- severity: low
- fix: packages/ui/src/components/ColorField/useColorPickBoundary.ts, packages/ui/src/components/PaintInput/PaintInput.tsx, packages/ui/src/components/GradientEditor/GradientEditor.tsx
- size: function
- cause: the applied value returned by `onChange` is ignored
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

<!-- done: 10 findings, files read: 17 -->
