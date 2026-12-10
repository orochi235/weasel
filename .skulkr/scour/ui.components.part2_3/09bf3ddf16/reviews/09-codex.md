## DataGrid drops inherited getters from the default column accessor
- where: packages/ui/src/components/DataGrid/rowSort.ts:10 (valueOf)
- scenario: Pass class instances with an own `id` and a prototype getter `score`, then declare a column with `id: 'score'` and no accessor. The default cells are blank and sorting preserves input order. The documented property lookup would read and sort by each score.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx if the intended contract is own properties only
- size: function
- cause: own-key lookup is narrower than the documented property lookup
- confidence: sure

## A DetailList with automatic columns collapses as a flex item
- where: packages/ui/src/components/DetailList/DetailList.module.css:14 (.frame)
- scenario: Put an untitled `<DetailList columns="auto">` beside a toolbar inside a horizontal flex layout, with the default `flex: 0 1 auto` sizing. The wrapper contributes zero intrinsic width due to inline-size containment, so it can end up zero-width even with room for both components. Its labels and values squeeze or overflow instead of using the available space.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: size containment erases the list's intrinsic inline size
- confidence: sure

## DetailList's automatic figures layout can overflow a normal inspector rail
- where: packages/ui/src/components/DetailList/DetailList.module.css:21 (.list)
- scenario: Give a 20rem-wide inspector `--wzl-params-label-width: 8em`, then set a DetailList to `columns="auto" values="figures"`. At the breakpoint it forces two label tracks, two figure tracks with an 8ch minimum each, and three column gaps. When their sum exceeds the inspector width, the grid extends past the rail instead of keeping one pair per line until both fit.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: breakpoint ignores the configurable track minima and gaps
- confidence: sure

## Two contained dialogs opened in one render make each other inert
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:76 (inertOutside)
- scenario: Set two dialogs under the same contained provider open in a single state update. React inserts both overlays before either effect runs. Each effect takes an inert hold on the other overlay, leaving even the top dialog's controls unfocusable. Only the lower overlay should become inert.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: sibling DOM presence is treated as prior overlay activation
- confidence: sure

## An open contained dialog retains removed background elements and leaves them inert after reparenting
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:81 (inertOutside)
- scenario: While a contained dialog is open, move a held toolbar from the portal root into the surrounding page chrome. The observer only handles additions and the toolbar remains inert outside the modal's viewport until it closes. Cycling background children during a long-lived modal also retains all removed nodes and repeat holds in `made` until close.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: holds are recorded per addition and released only at teardown
- confidence: sure

## Clicking outside a contained viewport can dismiss its dialog
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:115 (ContainedModal)
- scenario: Open a dismissable dialog in a workshop story, then click a usable workshop toolbar button outside the story. React Aria's outside-interaction handler sees a press outside the modal element and closes the story's dialog. The story box stands in for the viewport, so toolbar interaction outside that box should leave it open.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: the outside-press predicate is forwarded without checking the viewport boundary
- confidence: likely

## An inline Dialog can render a close button that does nothing
- where: packages/ui/src/components/Dialog/Dialog.tsx:117 (Dialog)
- scenario: Render `<Dialog inline title="Preview" showCloseButton />`. The enabled, focusable close control calls a missing callback and leaves the preview unchanged. An inline preview with no available close action should omit the control or present it as disabled.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the close button override applies even when inline mode has no close action
- confidence: sure

## A short dialog viewport can put footer actions outside the scrollable area
- where: packages/ui/src/components/Dialog/Dialog.module.css:254 (.header, .footer)
- scenario: Open a confirmation with a heading and footer in a shallow contained viewport, or zoom until both chrome rows together are taller than the modal's height cap. The body can shrink to zero, but the header and footer cannot shrink and only the body scrolls. The footer can end up outside the visible viewport with no way to scroll to it.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: the only scroll container excludes the fixed-height header and footer
- confidence: sure

## A long unbroken dialog title can push the close button outside the modal
- where: packages/ui/src/components/Dialog/Dialog.module.css:263 (.title)
- scenario: Use an unbroken generated filename as the title of a dialog with a close button in a narrow viewport. The title is a flex item with its automatic min-content width and no fallback word breaking. The modal width is capped, but the heading can still push the close button beyond that cap and offscreen. The heading should wrap or truncate while the close button stays reachable.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: the title's flex minimum is its longest unbreakable content
- confidence: sure

## Files read

packages/ui/src/components/DataGrid/index.ts
packages/ui/src/components/DataGrid/rowSort.ts
packages/ui/src/components/DetailList/DetailList.module.css
packages/ui/src/components/DetailList/DetailList.stories.module.css
packages/ui/src/components/DetailList/DetailList.stories.tsx
packages/ui/src/components/DetailList/DetailList.tsx
packages/ui/src/components/DetailList/index.ts
packages/ui/src/components/Dialog/ContainedModal.tsx
packages/ui/src/components/Dialog/Dialog.module.css
packages/ui/src/components/Dialog/Dialog.stories.tsx
packages/ui/src/components/Dialog/Dialog.tsx
packages/ui/src/components/Dialog/index.ts
packages/ui/src/components/Disabled/Disabled.stories.tsx

<!-- done: 9 findings, files read: 13 -->
