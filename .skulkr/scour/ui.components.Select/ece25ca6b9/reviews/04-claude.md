## An open list near the viewport's bottom hangs off-screen: the list's fixed 280px max-height ignores React Aria's max-height on the popover, and the over-trigger clamp measures the clamped popover
- where: packages/ui/src/components/Select/listbox.module.css:6 (.list max-height), packages/ui/src/components/Select/Select.module.css:119 (.popover max-height: inherit), packages/ui/src/components/Select/alignOverTrigger.tsx:112 (lowest)
- scenario: React Aria writes the room left below the popover's top into the popover's inline `max-height`, so the `.popover { max-height: inherit }` rule never wins, and the `.list` inside keeps its own `max-height: 280px` with no link to that figure. Take an `over` select whose trigger sits at the bottom of an 800px viewport (seat.bottom 780), its first row selected. Pass one: over ≈ −30, so the popover top moves to 750. React Aria then caps the popover at 800 − 12 − 750 = 38px. Pass two: `box.height` reads the capped 38, so `lowest` = 800 − 12 − 38 − 780 = −30, which equals `over`. The passes settle there. The 280px list overflows its 38px popover and runs 230px past the bottom edge, and the rows down there can't be reached by scrolling the list. It should instead lift the list until all 280px fit (top ≈ 508). The same overflow hits a `below` list whenever neither side has 280px free, as in a short overlay frame or with an on-screen keyboard.
- evidence: read (Popover.tsx passes `className` straight to React Aria's Popover; React Aria's position style includes `maxHeight` computed from the offset top; the jsdom tests in alignOverTrigger.test.tsx stub rects, so none of them exercises the cap)
- severity: medium
- fix: packages/ui/src/components/Select/listbox.module.css, packages/ui/src/components/Select/Select.module.css, packages/ui/src/components/Select/alignOverTrigger.tsx
- size: function
- cause: list height not bound to the popover's max-height; clamp measures capped box
- confidence: likely

## A `width='fit'` select mounted with a value never sizes for React Aria's own placeholder, so clearing the selection widens the trigger
- where: packages/ui/src/components/Select/Select.tsx:178 (keepsHint / ownHint), packages/ui/src/components/Select/Select.tsx:232 (TriggerValue Report)
- scenario: `<Select width="fit" options={MONTHS} selectedKey={month} />` with no `placeholder`. `ownHint` is filled only by `Report`, which renders only while the trigger shows its placeholder. Mounted with 'Nov' selected, the sizer holds just the month labels and the trigger is "Sep"-wide. When the consumer later sets `selectedKey` to null, React Aria's "Select an item" appears and `Report` adds it to the sizer, so the trigger widens and pushes its neighbors in the row. The docs promise a fit trigger that "neither swallows a toolbar's slack nor changes width as the selection moves". It should size for the hint from the start.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Select/Select.tsx
- size: function
- cause: hint learned only while the placeholder is shown
- confidence: sure

## With `width='fit'`, hiding the caret through the `--wzl-select-chevron` hook leaves a trailing gap
- where: packages/ui/src/components/Select/Select.module.css:203 (.fit .trigger grid-template-columns)
- scenario: The `.trigger` comment offers the hooks as a way to "draw the bare look … the chevron hidden" from context, through `--wzl-select-chevron: none`. In fill mode the trigger is a flex box, and a `display: none` caret takes neither space nor a gap. In fit mode the trigger is a grid with explicit `auto auto` columns, so the empty second track keeps the `gap: var(--wzl-space-3)` column gap. The trigger ends up a space-3 wider than its value, with blank space after the text. A fit trigger with no caret should be as wide as its widest option.
- evidence: read
- severity: low
- size: line
- cause: explicit grid track survives a hidden chevron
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
