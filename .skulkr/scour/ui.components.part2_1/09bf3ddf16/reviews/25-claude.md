## ColorField treats a color it cannot read as a real black, so an opacity edit overwrites it and a cancel does not restore it
- where: packages/ui/src/components/ColorField/ColorField.tsx:61 (hex8Of), with ColorField.tsx:103 (alphaLocked) and :112 (preview)
- scenario: `<ColorField alpha value="lab(50% 40 20)" onInput onChange onCancel>` (or `var(--accent)`, `rgb(from …)`), a string `value` accepts and a solid paint can hold. (1) Dragging the opacity slider to 50 commits `#00000080`: the color is lost to the placeholder black. The slider is locked for `mixed` and `unset` for this reason, but not here. (2) Pressing Escape on that drag, or unmounting mid-pick, sends `onInput('#000000ff')` and then `onCancel`, because `preview` compares `readHex8(from)` (null) with the putback and never matches. A previewing owner is left holding black instead of its original string. (3) Picking black closes "on the color it began from", so it cancels and never commits. Expected: an unreadable value acts as a placeholder (slider locked, any pick is a change) and a cancel gives back the string as written.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorField.tsx, packages/ui/src/components/ColorField/ColorField.test.tsx
- size: function
- cause: unreadable color collapsed to black with no placeholder flag
- confidence: sure

## ColorField with no `value`, `mixed` or `unset` presents black as held, and a pick of black is dropped
- where: packages/ui/src/components/ColorField/ColorField.tsx:78 (ColorField), props at :19
- scenario: the props type accepts `<ColorField alpha onChange={save} />`, or `value={color}` with `color` undefined and no flag. The field then draws a real black with its opacity slider live. Picking black calls `onCancel` and never `onChange`, so black cannot be chosen, and moving the slider commits `#000000xx`, a color nobody chose. The type also accepts `mixed` or `unset` together with a `value`, where the doc says to omit it. An absent value should either be `unset` or be refused by the type (`{ value: string } | { mixed: true } | { unset: true }`).
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorField.tsx, packages/ui/src/components/Properties/ColorControls.tsx
- size: design
- cause: three exclusive states typed as independent optional fields
- confidence: sure

## ComboBox accepts React Aria's `items` and `defaultItems`, draws neither, and `items` turns filtering off
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:59 (ComboBoxProps), passed through by `{...rest}` at :180
- scenario: `ComboBoxProps` omits React Aria's `children` but keeps `items` and `defaultItems`, whose only use is a render-function child, which the kit's `children?: ReactNode` refuses. `<ComboBox items={rows} />` typechecks and shows an empty list. `<ComboBox items={rows} options={opts} />` shows `opts`, but typing no longer narrows them: `useComboBoxState` skips `defaultFilter` whenever `props.items != null`, so both the default `'contains'` and an explicit `filter` are silently ignored. Both props should be omitted from the type.
- evidence: read (react-stately 3.52 `useComboBoxState`, react-aria-components 1.23 `ComboBox`)
- severity: low
- size: design
- cause: inherited props the wrapper cannot honor
- confidence: sure

## ComboBox accepts both `options` and `children` and silently drops the children
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:62 (ComboBoxProps), :225 (`rows ?? children`)
- scenario: `<ComboBox options={recent}><ComboBoxItem id="other">Other…</ComboBoxItem></ComboBox>` typechecks, but the "Other…" row never appears, because `rows ?? children` takes the options alone, even when `options` is `[]`. The two ways of giving rows should be two variants of the props type.
- evidence: read
- severity: low
- size: design
- cause: exclusive row sources typed as two optional fields
- confidence: sure

## CommandPalette's highlighted row is invisible under forced colors
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:56 (.rowActive)
- scenario: under Windows high contrast (`forced-colors: active`) the browser replaces author background and text colors, and `.rowActive` marks the highlight with only those two. Arrowing through the palette therefore shows no sign of which row Enter will run. DOM focus stays in the input, so no focus ring marks the row either. Other kit lists (`ItemList`, `Tree`) draw their selected row in the system highlight colors under `@media (forced-colors: active)`; this stylesheet has no such rule.
- evidence: read
- severity: low
- size: line
- cause: highlight drawn only with a background that forced colors removes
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

<!-- done: 5 findings, files read: 17 -->
