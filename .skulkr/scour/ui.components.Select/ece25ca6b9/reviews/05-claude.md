## The list's fixed 280px max-height ignores the max-height React Aria puts on the popover, so a clamped list spills past the viewport
- where: packages/ui/src/components/Select/Select.module.css:118 (.popover), packages/ui/src/components/Select/listbox.module.css:5 (.list)
- scenario: React Aria limits the space a popover can use by writing an inline `max-height` on the popover element (here `.popover`). The thing that scrolls is the listbox inside it (`.list`: `max-height: 280px; overflow: auto`). `.popover { max-height: inherit }` sets the popover's max-height from its portal parent, which has none, and the inline style overrides it anyway. Nothing passes the popover's limit down to the list. React Aria's own pattern puts `max-height: inherit` on the ListBox inside the popover. Case: a `popup="below"` select in a panel or window under about 300px tall, with room for neither the bottom nor the flipped placement, or a `popup="over"` list taller than the viewport. React Aria shrinks the popover's max-height to fit, but the list still draws 280px tall and runs past the viewport edge, and its lower rows can't be scrolled to. The list should be limited to the popover's max-height and scroll inside it.
- evidence: read (Popover.module.css's `.surface` sets no height or overflow either)
- severity: medium
- fix: packages/ui/src/components/Select/Select.module.css, packages/ui/src/components/Select/listbox.module.css
- size: line
- cause: `max-height: inherit` on the wrong element
- confidence: likely

## A bare select's focus ring ignores the `--wzl-select-focus-*` hooks
- where: packages/ui/src/components/Select/Select.module.css:72 (.bare .trigger[data-focus-visible])
- scenario: `.trigger` maps `--wzl-select-focus-border`, `--wzl-select-focus-shadow` and `--wzl-select-focus-outline` onto the frame's `--_frame-focus-*` properties so a surface can restyle focus. The `variant='bare'` comment says it draws "through the same hooks as the boxed look". But `.bare .trigger[data-focus-visible]` (specificity 0,3,0) writes `border-color: transparent; box-shadow: none; outline: 1px solid var(--wzl-focus-ring)` directly, which beats Field.module.css's `.frame[data-focus-visible]` (0,2,0). So a surface that sets `--wzl-select-focus-outline: none` or a custom ring on a bare select sees no change on focus, while the same hook works on a boxed select.
- evidence: read
- severity: low
- size: line
- cause: hard-coded declarations instead of hook defaults
- confidence: sure

## A `width='fit'` select that opens with a value grows when its value is later cleared
- where: packages/ui/src/components/Select/Select.tsx:198 (TriggerValue / Report), packages/ui/src/components/Select/Select.tsx:150 (keepsHint)
- scenario: With no `placeholder` prop, the fit sizer learns React Aria's localized placeholder ("Select an item") only through `Report`, and `Report` renders only while the trigger is showing that placeholder. Case: a select with `width="fit"`, short option labels and `defaultSelectedKey`, or a `selectedKey` that later becomes `null`. It first sizes to its widest option. When the key goes to null, `Report` fires, `ownHint` fills in, the sizer gains a longer line, and the trigger gets wider. That breaks the documented promise that a fit trigger "never resizes on select". The sizer should know the placeholder from the first render.
- evidence: read
- severity: low
- size: function
- cause: placeholder measured only once shown
- confidence: sure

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
