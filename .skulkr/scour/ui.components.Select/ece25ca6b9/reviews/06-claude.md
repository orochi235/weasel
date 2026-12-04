# Findings: ui.components.Select

## The list keeps its own 280px cap, so a popover React Aria limits below that spills the list past the edge
- where: packages/ui/src/components/Select/listbox.module.css:6 (.list), packages/ui/src/components/Select/Select.module.css:117 (.popover)
- scenario: React Aria writes the room it found into the popover's inline `max-height`. That inline value overrides `.popover { max-height: inherit }`, which therefore does nothing. The list inside keeps a fixed `max-height: 280px`, and the popover has no `overflow`. So a `popup='below'` select in a short viewport, or in a short overlay frame, can have less than 280px on both sides. One example is a trigger in the middle of a 400px-tall pane or phone-landscape window: React Aria limits the popover to about 170px, and the 280px list overflows the popover past the viewport edge. Its last rows are drawn off-screen, and they can't be scrolled to because the scroll container (the list) is not the clipped box. `AlignOverTrigger` reads `box.height` from that limited popover, not from the list, so its clamp is computed against the wrong height too. Expected: the list scrolls inside whatever height React Aria allows, e.g. `max-height: min(280px, inherit)`-style coupling or the cap moved onto the popover.
- evidence: read (React Aria's inline maxHeight on the popover is from memory of `useOverlayPosition`; no node_modules here)
- severity: medium
- fix: packages/ui/src/components/Select/listbox.module.css, packages/ui/src/components/Select/Select.module.css
- size: line
- cause: height cap on the list, room limit on the popover
- confidence: likely

## Trigger padding is physical, so in RTL the value gets the caret's side and the caret gets the value's
- where: packages/ui/src/components/Select/Select.module.css:16 (.trigger)
- scenario: `padding: var(--wzl-select-pad, 0 var(--wzl-space-3) 0 var(--wzl-space-5))` gives space-5 to the left and space-3 to the right. That is right for LTR, where the value starts on the left and the caret ends on the right. In an RTL document (Arabic, Hebrew) the flex row reverses: the value starts on the right, against space-3, and the caret sits on the left, against space-5. The two insets swap, and the RTL trigger is visibly lopsided compared with every LTR one. Expected: `padding-inline: var(--wzl-space-5) var(--wzl-space-3)` (with the hook still overriding).
- evidence: read
- severity: low
- size: line
- cause: physical padding shorthand
- confidence: sure

## A bare select's focus ring ignores the `--wzl-select-focus-*` hooks the boxed one honors
- where: packages/ui/src/components/Select/Select.module.css:72 (.bare .trigger[data-focus-visible])
- scenario: `.trigger` routes focus styling through `--wzl-select-focus-border`, `-shadow` and `-outline`, which feed `--_frame-focus-*` in Field's `.frame[data-focus-visible]` (0,2,0). The bare rule is (0,3,0) and hard-codes `border-color: transparent; box-shadow: none; outline: 1px solid var(--wzl-focus-ring)`. A surface that sets `--wzl-select-focus-outline` (or a visible `--wzl-select-border`) to restyle focus gets it on `variant='field'`, but it is silently dropped on `variant='bare'`. Expected: the bare rule supplies defaults through the hooks (`var(--wzl-select-focus-outline, 1px solid var(--wzl-focus-ring))`, etc.).
- evidence: read
- severity: low
- size: line
- cause: hard-coded values bypass hooks on one variant
- confidence: sure

## A `width='fit'` select with no placeholder that opens selected never learns React Aria's placeholder, so clearing it resizes the trigger
- where: packages/ui/src/components/Select/Select.tsx:200 (TriggerValue / ownHint)
- scenario: `ownHint` is captured only while `TriggerValue` renders the placeholder (`isPlaceholder`). Take a controlled `<Select width="fit" selectedKey="r" options={COLORS}>` with no `placeholder`. It mounts with a key, so `Report` never runs and the sizer holds only "Red", "Green" and "Blue". When the consumer later sets `selectedKey={null}`, the value shows React Aria's "Select an item", which is wider than any option. The fit trigger then grows (or clips) on that change, which is the "never resizes on select" promise `width='fit'` makes. Expected: the sizer always includes the default placeholder, read without depending on the first render being empty.
- evidence: read
- severity: low
- size: function
- cause: hint captured only from the placeholder path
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
