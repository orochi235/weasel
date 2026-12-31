## Hyphenated names sort their numeric suffixes in reverse
- where: packages/ui/src/components/DataGrid/rowSort.ts:48 (textKey)
- scenario: Sort a name column containing `Item-2` and `Item-10` ascending. The names are keyed as `Item` with numbers −2 and −10, so Item-10 comes first. Here the hyphen separates a name from its sequence number, and Item-2 should come first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: treats a hyphen adjoining a word as a minus sign
- confidence: sure

## Two-up measurement ignores the width of fixed-size content in text rows
- where: packages/ui/src/components/DetailList/DetailList.module.css:120 (measuring text values)
- scenario: In a 360px-wide auto DetailList, put a 220px-wide button in each of two text rows with short labels. Each fits in a single pair. The measurement makes each text value contribute zero intrinsic inline size, so the list switches to two pairs and the buttons overflow their tracks. The documented fit should retain one pair per line.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/useTwoUp.ts
- size: function
- cause: inline-size containment suppresses the entire text cell's intrinsic contribution
- confidence: sure

## Compact quantity strings sort by mantissa instead of magnitude
- where: packages/ui/src/components/DataGrid/rowSort.ts:53 (textKey)
- scenario: A grid accessor returns the documented `@weasel-js/quantity` `formatCompact` output for counts of 950 and 1000. The ascending sort puts `1.00K` ahead of `950`, because the K is split off before calling the parser that can read it. The count of 950 should come first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detaches magnitude suffix before numeric parsing
- confidence: sure

## A change to an inherited label rail can leave auto columns stuck in one-up
- where: packages/ui/src/components/DetailList/useTwoUp.ts:35 (useTwoUp)
- scenario: Keep a 360px-wide auto list with two short plain-text labels and values in a parent whose label rail changes from 180px to 70px. The list starts one-up, and the narrower rail makes two pairs fit. If the rows keep their heights, the observer receives no box change because it watches the list and elements inside the cells. The ancestor style mutation is outside its mutation observer and the list stays one-up until another trigger remeasures it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observes list and content size but misses changes to the inherited track width
- confidence: sure

## One long label can prevent two-up even when the two independent rails fit
- where: packages/ui/src/components/DetailList/useTwoUp.ts:12 (twoPairWidth)
- scenario: Put a roughly 200px label on the first row and a roughly 30px label on the second, with short values in a 360px-wide auto list. The two label tracks in the actual two-up grid can fit their respective labels plus values and gaps. The probe instead measures the wider label across both rows and doubles it to 400px before gaps, leaving both rows on separate lines.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DetailList/DetailList.module.css
- size: function
- cause: doubles the maximum from one shared rail instead of measuring both alternating tracks
- confidence: sure

## A renderable iterable containing only empty values suppresses the DetailRow placeholder
- where: packages/ui/src/components/DetailList/DetailList.tsx:104 (DetailRow)
- scenario: Give a DetailRow a `Set` containing only an empty string and null as its children. React accepts this iterable and draws nothing. The component treats the Set itself as visible and omits the documented placeholder for a list of empty values.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/fieldSemantics.tsx
- size: function
- cause: slot visibility check traverses arrays and fragments only
- confidence: sure

## Closing a contained dialog drops an explicitly retained exiting overlay
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:73 (ContainedModal)
- scenario: A controlled Dialog uses `isExiting` to keep its overlay mounted while it fades, and switches from `open={true}` to `open={false}` with `isExiting={true}`. The regular ModalOverlay can render in that state. In a contained portal, the early return removes the overlay in the closing commit, so the supported exit state and its style callback never run for that commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exit-state rendering is gated exclusively on open state
- confidence: sure

## Escape in one contained root depends on whether a separate root opened a dialog afterward
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:60 (ContainedModal)
- scenario: Open a dialog in each of two independent contained previews. The first preview remains interactive because the second makes only its own root inert. Click a field in the first dialog and press Escape. React Aria's useOverlay dismissal is gated on its shared visible-overlay stack, so the first stays open while the second is on that stack. Escape should dismiss the active dialog within its own root.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: document-wide dismissal stack used for root-scoped modal behavior
- confidence: likely

## An explicitly requested close button can be inert in a controlled dialog
- where: packages/ui/src/components/Dialog/Dialog.tsx:95 (Dialog)
- scenario: Render a controlled Dialog with `open` and `showCloseButton`, and omit `onOpenChange`. This combination typechecks and renders a working-looking Close dialog button in either modal path. The controlled state cannot change and has no callback, so activating the button leaves the dialog open. The API should reject this combination or withhold the unusable button.
- evidence: read
- severity: low
- fix:
- size: design
- cause: close-button eligibility ignores ownership of controlled open state
- confidence: sure

## The DetailList story assigns Ungroup's shortcut to deferred selection collapse
- where: packages/ui/src/components/DetailList/DetailList.stories.tsx:48 (rows)
- scenario: A reader follows the story's ⌘⇧G shortcut for `select.collapseDeferred`. The standard bindings dispatch `ungroup` instead. The cited action runs through the select tool's click binding when a press was deferred.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story combines one action's metadata with another action's keybinding
- confidence: sure

## The Dialog top placement hook moves the box sideways in vertical writing mode
- where: packages/ui/src/components/Dialog/Dialog.module.css:36 (modal placement)
- scenario: Place a Dialog in a Japanese vertical-rl overlay with `--wzl-dialog-top: 10%`. The hook is documented as positioning the physical top edge using the overlay height. The block-start inset instead positions the right edge using the overlay width, while the height cap still subtracts the percentage of height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: physical top placement hook applied as a logical block inset
- confidence: sure

## Files read

packages/ui/src/components/DataGrid/index.ts
packages/ui/src/components/DataGrid/rowSort.ts
packages/ui/src/components/DetailList/DetailList.module.css
packages/ui/src/components/DetailList/DetailList.stories.module.css
packages/ui/src/components/DetailList/DetailList.stories.tsx
packages/ui/src/components/DetailList/DetailList.tsx
packages/ui/src/components/DetailList/index.ts
packages/ui/src/components/DetailList/useTwoUp.ts
packages/ui/src/components/Dialog/ContainedModal.tsx
packages/ui/src/components/Dialog/Dialog.module.css
packages/ui/src/components/Dialog/Dialog.stories.tsx
packages/ui/src/components/Dialog/Dialog.tsx
packages/ui/src/components/Dialog/index.ts

<!-- done: 11 findings, files read: 13 -->
