## Clicking a ComboBox row that is a link or runs an action commits the previously selected option
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:176 (ComboBox, `pressing` and the `onSelectionChange` wrapper)
- scenario: `<ComboBox defaultSelectedKey="r" onCommit={…}>` holding a `<ComboBoxItem href="/new">`. The user opens the list and clicks the link row. `pressing` sets `pickRef` for any press in the list; React Aria opens the link, then calls `manager.setSelectedKeys(manager.selectedKeys)` "so that combobox closes", which reports the unchanged key `'r'` through `onSelectionChange`. The wrapper sees `pickRef` set and calls `onCommit({ source: 'option', key: 'r' })`, though nobody picked Red. The same happens for a clicked `onAction` row when `selectedKey` and `inputValue` are both controlled and the typed text differs from the selected label: the `react-aria-item-action` event runs `state.close()` → `commitSelection`, which reports the old key inside the press. Pressing Enter on the same rows commits nothing (`row.onAction || row.href` returns early), so mouse and keyboard answer differently.
- evidence: read
- severity: medium
- size: function
- cause: pick flag set for any press in the list, not only on a selectable row
- confidence: sure

## A load that fails after the user stops typing never shows its error under the default filter
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:189 (ComboBox, `allowsEmptyCollection`)
- scenario: `<ComboBox options={[]} loading loadError={null}>` with the default `'contains'` filter. The user types "br": the collection is empty and `allowsEmptyCollection` is false, so React Aria does not open the list, and it records the text as `lastValue`. The request then fails and `loadError` is set. `allowsEmptyCollection` becomes true, but React Aria opens only when `inputValue !== lastValue`, or when a non-empty collection returns, so the popover stays shut and `errorLabel` is not seen until the user types again. The prop's doc says a failed load is shown whatever the `filter` or `allowsEmptyCollection`. The existing test sets `loadError` before typing, so it does not meet this order.
- evidence: read
- severity: medium
- size: function
- cause: the list is allowed to be empty only once the error is set, after the chance to open has passed
- confidence: sure

## Cancelling an edit of a color ColorField cannot read overwrites it with black
- where: packages/ui/src/components/ColorField/ColorField.tsx:125 (ColorField, `preview`; also `hex8Of` at :64)
- scenario: `value="lab(60% 40 20)"` or `value="var(--accent)"` (a solid paint's color may be any CSS string, and PaintInput passes it here), with a live `onInput`. The user starts a pick or an opacity drag, and it is abandoned (Escape on the slider, unmount, a hold, or a pick closed on its starting color). The putback calls `preview('#000000')` or `preview('#000000ff')`. `readHex8(from)` is null, so it never equals `readHex8(next)`, and `onInput` receives black instead of the original string before `onCancel`. The owner is left holding black, though the edit was cancelled and `onCancel` promises that `onInput` got the starting color back. Because the field is not treated as a placeholder, the opacity slider is also enabled, and moving it commits `#000000xx` over the real color, which is the write the `mixed`/`unset` lock exists to prevent.
- evidence: read
- severity: medium
- size: function
- cause: unreadable color treated as a real black instead of as a placeholder
- confidence: sure

## ComboBox accepts `items`, `defaultItems`, `value` and `onChange`, which it ignores or which override its own props
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:59 (ComboBoxProps)
- scenario: the `Omit` over `RACComboBoxProps<object>` leaves React Aria's collection and value props in the type. `<ComboBox items={rows} />` or `<ComboBox defaultItems={rows} />` type-checks and draws no rows, since `children` is a `ReactNode` and cannot be the render function those need. Passing `items` beside `options` also turns filtering off, because React Aria skips `defaultFilter` whenever `items` is set, so typing no longer narrows the list whatever `filter` says. `value` beside `selectedKey` wins and `selectedKey` is silently dropped, and `value`/`onChange` are typed as a bare `Key` instead of `T`.
- evidence: read
- severity: low
- size: design
- cause: React Aria props the wrapper cannot honor are not omitted from its type
- confidence: sure

## A disabled ComboBox with a `name` still submits its value
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:181 (ComboBox)
- scenario: `<form><ComboBox name="color" options={…} defaultSelectedKey="r" disabled /></form>`. React Aria's ComboBox writes `<input type="hidden" name="color" value="r">` with no `disabled` on it, and the wrapper passes `name` through in `rest` whatever the hold is. The form therefore submits `color=r` for a disabled control, where a native disabled control is left out. With `allowsCustomValue` the name goes on the text input instead, which is natively disabled and is left out, so the same disabled control submits or not depending on an unrelated prop.
- evidence: read
- severity: low
- size: line
- cause: `name` passed to React Aria while disabled
- confidence: likely

## `useColorPickBoundary.finish` returns the color picked, not the color the owner applied
- where: packages/ui/src/components/ColorField/useColorPickBoundary.ts:12 (useColorPickBoundary)
- scenario: a `PaintInput` whose `onChange` returns a different applied paint (it snaps to a palette, as the return value is documented to allow). With a pick pending, the user switches the paint kind to linear. `finish` commits the pick through the wrapped `onChange`, which stores `next` and passes the owner's return value on without reading it. `finish` then returns the unsnapped paint, `switchKind` converts that one, and the gradient is seeded from a color the owner refused.
- evidence: read
- severity: low
- size: line
- fix: packages/ui/src/components/ColorField/useColorPickBoundary.ts, packages/ui/src/components/PaintInput/PaintInput.tsx
- cause: applied value returned by `onChange` ignored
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
