## A bare or property-row select still draws the theme's sunken bevel at rest
- where: packages/ui/src/components/Select/Select.module.css:66 (`.bare .trigger`), with the hook block at :5 (`.trigger`)
- scenario: under `win9xTheme` or `platinumTheme` (both set `--wzl-bevel-sunken`), render `<Select variant="bare" …>` or any select inside a `PropertyRow` (whose `.row` sets the select hooks for a boxless look: transparent fill and border, no padding). The trigger is a `.frame`, and `Field.module.css:90` gives every frame `box-shadow: var(--wzl-bevel-sunken, none)`. Neither `.bare .trigger` nor the `--wzl-select-*` hooks touch the resting `box-shadow` (only the focus rule clears it), so the "no box" select draws an inset bevel well around its bare value. It should draw no shadow at rest, as it draws no fill or border.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.module.css, packages/ui/src/components/Properties/PropertyRow.inline.css
- size: line
- cause: bare look overrides border and fill but not the frame's bevel shadow; no resting-shadow hook
- confidence: likely

## A fit select whose chevron is hidden by the hook keeps an empty column and its gap
- where: packages/ui/src/components/Select/Select.module.css:197 (`.fit .trigger` / `.fit.underlined .trigger, .fit.plain .trigger`)
- scenario: a `width="fit"` select inside a `PropertyRow` (which sets `--wzl-select-chevron: none`), with the default `variant='field'`, so `indicator` stays `'chevron'`. The trigger is a grid with `grid-template-columns: auto auto` and `gap: var(--wzl-space-3)`. The hidden chevron leaves the second column empty, but the gap between the two explicit tracks still applies. The trigger is `--wzl-space-3` wider than its widest label, and an end-aligned value stops that far short of the row's edge. Only `indicator='underline'`/`'none'` collapse to one column, and the hook route the `.trigger` comment says draws "the chevron hidden" does not.
- evidence: read
- severity: low
- size: line
- cause: grid tracks keyed on the `indicator` class, not on whether the chevron displays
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

<!-- done: 2 findings, files read: 11 -->
