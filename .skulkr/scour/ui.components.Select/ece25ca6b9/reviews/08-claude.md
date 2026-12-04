## `variant='bare'` ignores the `--wzl-select-focus-border/-shadow/-outline` hooks
- where: packages/ui/src/components/Select/Select.module.css:73 (`.bare .trigger[data-focus-visible]`)
- scenario: a surface sets `--wzl-select-focus-outline: 2px solid red` (or `-focus-border`/`-focus-shadow`) around a `variant='bare'` select and focuses it from the keyboard → the trigger still draws `1px solid var(--wzl-focus-ring)`, a transparent border and no shadow, because this (0,3,0) rule hard-codes all three over the frame's `--_frame-focus-*` hooks (Field.module.css:105-111). The `.trigger` comment says these hooks are how a surface restyles the visible box; on the bare path they are dropped. It should fall back the same way the bare fill and border do, e.g. `outline: var(--wzl-select-focus-outline, 1px solid var(--wzl-focus-ring))`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Select/Select.module.css
- size: line
- cause: hard-coded values in place of the hooks
- confidence: sure

## A `width='fit'` select whose chevron is hidden through `--wzl-select-chevron: none` keeps a blank gap at its end
- where: packages/ui/src/components/Select/Select.module.css:203 (`.fit .trigger`)
- scenario: an `indicator='chevron'` select with `width='fit'` inside a surface that sets `--wzl-select-chevron: none` (PropertyRow.inline.css:93 does, to draw the bare look from context) → `.chevron` becomes `display: none`, but the grid still has `grid-template-columns: auto auto` and `gap: var(--wzl-space-3)`. The empty second track collapses to 0, but the column gap stays, so the trigger is `--wzl-space-3` wider than its widest option, with blank space after the value. The flex (`fill`) path has no such gap, because a `display: none` item takes no gap there. The single-column template is applied only for `indicator` `underline`/`none` (`.fit.underlined`/`.fit.plain`), not when the hook hides the caret.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Select/Select.module.css
- size: line
- cause: grid template keyed on the indicator class, not on whether the chevron renders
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
