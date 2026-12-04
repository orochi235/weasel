## A Select's list ignores the height React Aria limits its popover to, so on a short viewport it spills past the screen
- where: packages/ui/src/components/Select/Select.module.css:125 (`.popover { max-height: inherit }`), packages/ui/src/components/Select/listbox.module.css:6 (`.list { max-height: 280px }`)
- scenario: React Aria writes the room it found as an inline `max-height` on the popover element (with `--trigger-width`), and the inline style beats `.popover { max-height: inherit }`, so that rule never applies. The list's own cap is a fixed 280px, and nothing ties it to the popover's limit; React Aria's documented pattern puts `max-height: inherit` on the list so it takes the popover's value. Take a `popup="below"` Select (or an `over` one showing its placeholder, which hangs below and flips) in a window or overlay frame with about 180px free on either side of the trigger. React Aria sets the popover's max-height near 160px, but the 280px list overflows the popover, which has no overflow rule, and runs off the screen; the rows past the edge can't be scrolled into view, because the list's scroll box itself extends off-screen. In `over` mode, `AlignOverTrigger` clamps against `box.height`, the popover's capped height and not the list's, so it lets the list spill too. Expected: the list scrolls inside the height React Aria gives it. ComboBox shares `listbox.module.css`.
- evidence: read (RAC Popover spreads `overlayProps.style`, which includes `maxHeight`, inline; `Popover.module.css` `.surface` sets no max-height or overflow; no test checks the list's height)
- severity: medium
- fix: packages/ui/src/components/Select/Select.module.css, packages/ui/src/components/Select/listbox.module.css
- size: line
- cause: `max-height: inherit` on the popover instead of the list
- confidence: likely

## A `width='fit'` sizer measures nothing for items a consumer wraps in their own component
- where: packages/ui/src/components/Select/optionLabels.tsx:24 (optionLabels)
- scenario: In the children form, `optionLabels` reads a label from `c.props.children` of each direct child, looking into a fragment or `SelectSection` only. Write `const FontRow = ({ name }) => <SelectItem id={name}>{name}</SelectItem>` and `<Select width="fit">{fonts.map((n) => <FontRow key={n} name={n} />)}</Select>`: React Aria's collection renders the rows, but the sizer gets `FontRow`'s `children` (undefined), so the sizer stack is empty. The trigger then sizes to whatever value it shows and changes width on every selection, which the `width` doc says `fit` never does. A wrapper around a `SelectSection` is worse: its whole `SelectItem` subtree is rendered into the sizer span, outside any ListBox.
- evidence: read
- severity: low
- size: function
- cause: sizer reads element props, not the built collection
- confidence: likely

## An end- or start-aligned list over its trigger lines rows up on the wrong edge when the trigger's direction differs from the popover's
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:89 (AlignOverTrigger)
- scenario: `data-align` ('start' or 'end') is computed from the trigger's computed `direction` (`rtlText`), but it drives `justify-content: flex-end` on rows inside the popover, which resolves against the popover's own direction. The popover portals to the nearest themed ancestor, which need not sit inside the trigger's `dir` subtree. Take a trigger inside a `dir="rtl"` panel on an LTR page, with no `--wzl-select-align`. Then `toRight` is true and `data-align` is 'start', so the LTR popover sets its rows from the left, while `crossOffset` lines up the selected label's right edge with the value's right edge. The selected row lands over the value, but every other row is set from the opposite edge. Expected: the alignment is computed against the popover's direction.
- evidence: read
- severity: low
- size: line
- cause: two direction sources (trigger CSS vs popover CSS)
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

<!-- done: 3 findings, files read: 11 -->
