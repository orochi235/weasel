## A bare select still draws the theme's sunken bevel around its value
- where: packages/ui/src/components/Select/Select.module.css:68 (`.bare .trigger`)
- scenario: `<Select variant="bare">` under the platinum theme. `.frame` (Field.module.css:90) sets `box-shadow: var(--wzl-bevel-sunken, none)`, and platinum sets that token to `inset 1px 1px 0 …, inset -1px -1px 0 …, inset 0 0 0 2px var(--wzl-bevel-dark)`. `.bare .trigger` clears the fill, the border and the padding but not the shadow, so the "no box" select draws a 2px dark inset well around its value at rest. It should draw no box, the way it does under the default theme, where the token is `none`.
- evidence: read (Field.module.css:84-95, platinum.theme.json:377-380)
- severity: medium
- fix: packages/ui/src/components/Select/Select.module.css
- size: line
- cause: bare look resets border/bg but not the frame's bevel shadow
- confidence: sure

## A `width='fit'` select changes width when it goes mixed, or when it is cleared to its placeholder
- where: packages/ui/src/components/Select/Select.tsx:180 (Select, `keepsHint` / FitSizer `placeholder`)
- scenario: the sizer only measures whichever hint is in force at the moment. (a) `mixed` toggles: with `mixed`, `placeholder` becomes `MIXED_HINT`, and without it the hint is `placeholderProp` (or none). A fit select with short options ("On"/"Off") in a property panel widens to "Mixed" when the canvas selection spans two values that differ, and narrows again when it doesn't. (b) No `placeholder` and a selected key: `ownHint` is reported only while React Aria's placeholder is showing, so the sizer holds only the options. A controlled `selectedKey` set to `null` shows "Select an item", and the trigger grows to fit it. Either way this breaks the documented `fit` contract: "neither … nor changes width as the selection moves". The sizer should hold every hint the trigger can show: the given placeholder, `MIXED_HINT` when the select can go mixed, and React Aria's own.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx, packages/ui/src/components/Select/optionLabels.tsx
- size: function
- cause: sizer measures only the hint currently in force
- confidence: likely

## A bare select's focus ring ignores the `--wzl-select-focus-*` hooks
- where: packages/ui/src/components/Select/Select.module.css:74 (`.bare .trigger[data-focus-visible]`)
- scenario: a surface sets `--wzl-select-focus-outline`, `--wzl-select-focus-shadow` or `--wzl-select-focus-border` to restyle a select's focus ring. `.trigger` routes those hooks to `--_frame-focus-*`, and the stylesheet's own comment says the hooks draw the bare look too. But `.bare .trigger[data-focus-visible]` (0,3,0) declares `border-color: transparent; box-shadow: none; outline: 1px solid var(--wzl-focus-ring)` outright, which beats `.frame[data-focus-visible]` (0,2,0). So for `variant="bare"` the surface's hooks are silently dropped, while `.bare .trigger` just above does honor `--wzl-select-pad`, `--wzl-select-bg` and `--wzl-select-border` through `var(…, default)` fallbacks.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Select/Select.module.css
- size: line
- cause: bare focus rule hard-codes values instead of defaulting the hooks
- confidence: sure

## A `shortcut` tooltip on a Select named only by its enclosing Field reads a bare "⌘K"
- where: packages/ui/src/components/Select/Select.tsx:205 (Select, `tooltipContent` call)
- scenario: `<Field label="Blend"><Select shortcut="⌘B" options={…} /></Field>`. The JSDoc says that inside a `Field`, with no `label` or `aria-label` of its own, the select takes the field's label, and that `shortcut` hovers as `Name (⌘K)`. But the name passed to `tooltipContent` is only `rest['aria-label']` or the select's own string `label`. The field's label reaches React Aria as `aria-labelledby` (racField.ts:22) and never reaches the tooltip, so the tooltip reads "⌘B" with no name.
- evidence: read (buttonTooltip.tsx:27-33, racField.ts:18-28)
- severity: low
- fix: packages/ui/src/components/Select/Select.tsx (and wherever the Field's label text can be read)
- size: function
- cause: tooltip name ignores the Field-provided label
- confidence: likely

## Files read
packages/ui/src/components/Select/Select.fontOptions.stories.module.css
packages/ui/src/components/Select/Select.fontOptions.stories.tsx
packages/ui/src/components/Select/Select.module.css
packages/ui/src/components/Select/Select.stories.module.css
packages/ui/src/components/Select/Select.stories.tsx
packages/ui/src/components/Select/Select.tsx
packages/ui/src/components/Select/alignOverTrigger.tsx
packages/ui/src/components/Select/index.ts
packages/ui/src/components/Select/listbox.module.css
packages/ui/src/components/Select/optionLabels.tsx
packages/ui/src/components/Select/selectItem.tsx

<!-- done: 4 findings, files read: 11 -->
