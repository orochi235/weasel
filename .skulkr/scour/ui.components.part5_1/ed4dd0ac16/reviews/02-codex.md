## Legend loses its list semantics in Safari
- where: packages/ui/src/components/Legend/Legend.tsx:25 (Legend)
- scenario: A VoiceOver user in Safari reads a chart legend outside a navigation landmark. The reset removes list markers and Safari drops the implicit list role, so the color key is no longer announced as a list.
- evidence: read
- severity: low
- fix:
- size: line
- cause: marker reset without an explicit list role
- confidence: likely

## KeymapHint strips the semantic grouping of shortcut rows
- where: packages/ui/src/components/KeymapHint/KeymapHint.module.css:26 (.row)
- scenario: On Safari with VoiceOver, opening the Loupe keymap puts its shortcuts in a markerless list whose items use display: contents. The list and row grouping can disappear from the accessibility tree, losing the item boundaries between each key and its action.
- evidence: read
- severity: low
- fix: packages/ui/src/components/KeymapHint/KeymapHint.tsx
- size: function
- cause: marker reset and display: contents applied to semantic list elements
- confidence: likely

## A draft can overwrite a replacement entry at the same position
- where: packages/ui/src/components/ListEditor/entryDraft.ts:13 (useEntryDraft)
- scenario: Edit B in [A, B] with idle settling off, then have the parent replace the list with [C, D] while the field is focused. Blurring writes the draft for B into D, because the original index is applied to the new value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft ownership tracks position alone across external updates
- confidence: sure

## An open add menu writes from stale list state
- where: packages/ui/src/components/ListEditor/AddEntry.tsx:38 (AddEntry)
- scenario: Open a two-kind add menu when the list contains [A]. A parent update replaces it with [A, B] and reaches maxItems while the menu is open. Choosing a kind still invokes the captured onAdd with the old list and old enabled state, emitting [A, new] and dropping B instead of declining the add. useMenuTrigger stores the entries and their run callbacks at opening.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/ListEditor.tsx
- size: function
- cause: menu action captures the insertion handler at open time
- confidence: sure

## Disabling reordering mid-drag still allows a drop
- where: packages/ui/src/components/ListEditor/listEntries.ts:50 (useEntryMoves)
- scenario: Start dragging the first row, then have the host switch the list to readOnly before releasing at the bottom. The existing pointer session still invokes onReorder and writes the reordered list, because enabled only gates keyboard moves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag completion ignores current access
- confidence: sure

## A custom entry can still write through a disabled list
- where: packages/ui/src/components/ListEditor/ListEditor.tsx:125 (ListEditor)
- scenario: Use the supported renderEntry callback to draw a native button whose click calls set, then pass readOnly. A native button does not consume the kit's hold context, and invoking the supplied setter still changes the list.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: custom-entry setter bypasses the list access check
- confidence: sure

## Add and remove can send focus to a disabled text input
- where: packages/ui/src/components/ListEditor/listEntries.ts:21 (useListFocus)
- scenario: Use entryDisabled to lock index zero. Remove index one via its focused Remove button. The focus request targets the previous row, tries its disabled input and takes no fallback, losing keyboard focus instead of placing it on a usable control. Adding an entry with a disabled input can fail the same way.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus routing tests input presence without checking focusability
- confidence: sure

## Removing to minItems can leave no focus target in a full list configuration
- where: packages/ui/src/components/ListEditor/listEntries.ts:27 (useListFocus)
- scenario: Use custom entries, maxItems=2, minItems=1, and newEntry=[] to allow removal only. Remove the second of two rows. The remaining Remove button is now disabled and the fallback Add is always disabled, even if the remaining entry has a usable reorder handle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: removal fallback assumes Add is enabled
- confidence: sure

## A short curved Jog can stack all three transport buttons at one endpoint
- where: packages/ui/src/components/Jog/JogAlong.tsx:42 (JogAlong)
- scenario: Render a seekable Jog on a 20px arc. With three 24px buttons, a 30px readout and 4px gaps, the 198px row starts at -89px. The three buttons end at -65px, -37px and -9px, so useRunRow holds all three at the start of the arc. They overlap and the covered buttons cannot be clicked. The reserved 80px scrubber is also clipped to at most 20px.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: centered overflow pins whole controls to the same endpoint
- confidence: sure

## LiveQuantity initially shows stale text for a delayed measurement
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:51 (LiveQuantity)
- scenario: Mount a duration readout whose measurement arrived 400ms earlier at 0.2 seconds and advances at 0.001 per ms. The current value is 0.6 seconds and formats as 0:01, but the component commits 0:00 and only corrects it from a timer and frame scheduled after that commit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initial render uses measurement time instead of host time
- confidence: sure

## A scaled LiveQuantity feeds its own transformed width back into layout
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:73 (LiveQuantity)
- scenario: Put a ticking duration in an ancestor with transform: scale(2). A natural 40px readout measures 80px and sets its CSS minimum to 80px, then measures at least 160px on the next tick and keeps doubling on subsequent renders.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: viewport-space width reused as layout-space minimum
- confidence: sure

## The timed LiveQuantity stories start running before they are opened
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.stories.tsx:12 (module-level story arguments)
- scenario: Load the story module, spend a minute on another story, then open Countdown or Ago. They catch up using that original module timestamp, so Countdown no longer starts at one minute and Ago skips the advertised 58-second starting state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: timestamp captured at module evaluation
- confidence: sure

## Editing the menu items in ReadsItsValue can crash the story
- where: packages/ui/src/components/MenuButton/MenuButton.stories.tsx:45 (ReadsItsValue)
- scenario: Supply an items arg containing a value outside INSTRUMENTS, then choose that item. The trigger renders the supplied menu and stores the chosen value, but the label lookup uses INSTRUMENTS, so the non-null assertion is followed by reading label on undefined.
- evidence: read
- severity: low
- fix:
- size: function
- cause: label lookup uses a different item source than the menu
- confidence: sure

## MenuButton's asymmetric padding swaps its intended sides in RTL
- where: packages/ui/src/components/MenuButton/MenuButton.module.css:6 (.trigger)
- scenario: Open a framed MenuButton in an RTL panel. The row reverses so the caret points out from the label on the left, but the physical left padding still receives the larger label-side inset, making the caret side the wider side.
- evidence: read
- severity: low
- fix:
- size: line
- cause: physical padding on a direction-sensitive row
- confidence: sure

## An idle text draft can commit after the list becomes read-only
- where: packages/ui/src/components/ListEditor/ListEditor.tsx:100 (ListEditor)
- scenario: Type in an enabled field with the default idle settling, then have the parent set readOnly before the idle delay expires. The native field stops accepting typing but the outstanding idle callback still sends onChange while held. The blur handler can likewise settle a pending draft after the hold.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/entryDraft.ts
- size: function
- cause: access changes do not gate or cancel automatic draft commits
- confidence: sure

## Inserting a row above an active drag changes which entry is dropped
- where: packages/ui/src/components/ListEditor/listEntries.ts:46 (useEntryMoves)
- scenario: Begin dragging B from [A, B, C]. The parent prepends X during the drag. The drag still carries id "1", which now identifies A, so dropping at the end moves A instead of B.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: drag IDs are recomputed from mutable positions
- confidence: sure

## A bare current menu label ignores its hover foreground
- where: packages/ui/src/components/MenuButton/MenuButton.module.css:16 (.trigger[data-current] .label)
- scenario: Render a MenuButton with bare and current together and hover its label. The trigger changes to the accent foreground, but the label's more specific current rule overrides the bare rule that would inherit it. The caret changes color while the label stays at the default foreground.
- evidence: read
- severity: low
- fix:
- size: line
- cause: current-label specificity defeats bare-label inheritance
- confidence: sure

## Files read

packages/ui/src/components/Jog/JogAlong.module.css
packages/ui/src/components/Jog/JogAlong.tsx
packages/ui/src/components/Jog/index.ts
packages/ui/src/components/KeymapHint/KeymapHint.module.css
packages/ui/src/components/KeymapHint/KeymapHint.stories.tsx
packages/ui/src/components/KeymapHint/KeymapHint.tsx
packages/ui/src/components/KeymapHint/index.ts
packages/ui/src/components/Legend/Legend.module.css
packages/ui/src/components/Legend/Legend.stories.tsx
packages/ui/src/components/Legend/Legend.tsx
packages/ui/src/components/Legend/index.ts
packages/ui/src/components/ListEditor/AddEntry.tsx
packages/ui/src/components/ListEditor/ListEditor.module.css
packages/ui/src/components/ListEditor/ListEditor.stories.tsx
packages/ui/src/components/ListEditor/ListEditor.tsx
packages/ui/src/components/ListEditor/entryDraft.ts
packages/ui/src/components/ListEditor/index.ts
packages/ui/src/components/ListEditor/listEntries.ts
packages/ui/src/components/LiveQuantity/LiveQuantity.module.css
packages/ui/src/components/LiveQuantity/LiveQuantity.stories.tsx
packages/ui/src/components/LiveQuantity/LiveQuantity.tsx
packages/ui/src/components/LiveQuantity/index.ts
packages/ui/src/components/MenuButton/MenuButton.module.css
packages/ui/src/components/MenuButton/MenuButton.stories.module.css
packages/ui/src/components/MenuButton/MenuButton.stories.tsx
<!-- done: 17 findings, files read: 25 -->
