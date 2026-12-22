## Adding a box after deleting an earlier one stacks two boxes in the same slot
- where: apps/guide-stoat/src/steps/17-presets/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then Add box again → the surviving Box 2 and the new Box 2 share the second slot while the first slot stays empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: count used as free-slot index
- confidence: sure

## Drawing a box consumes an Add box row slot
- where: apps/guide-stoat/src/steps/17-presets/edits.ts:25 (addedBoxesOf)
- scenario: Draw four boxes with R anywhere on the page → Add box refuses with “The row is full” even though none of its row slots has been used. Duplicating an opening box also counts against the row.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/Stoat.tsx
- size: design
- cause: inferred row membership from box role and opening IDs
- confidence: sure

## The overview bypasses the editor’s minimum resize dimensions
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:256 (StoatEditor)
- scenario: Select and resize the same box in the overview → the overview has the editing features and shared scene but omits the main canvas's 60 × 40 clamp, so it can leave the shared box below that minimum.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize behavior passed to one editing canvas
- confidence: sure

## The Start color slider presents blue for fills it cannot represent
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:195 (StoatEditor)
- scenario: Recolor the opening scene once so the Done gradient moves to Start → the slider points to blue and announces its hex code although the box has a gradient. Deleting Start likewise leaves a live slider with a blue value whose edits have no effect.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unmapped and missing fills coerced to the first color
- confidence: sure

## Resizing a box leaves its label at the old center
- where: apps/guide-stoat/src/steps/17-presets/drawBox.ts:68 (LABEL_PAINTER.paint)
- scenario: Drag Start's right resize handle inward → the box shrinks while the label stays at the center of its original rectangle. The kit's resize deliberately holds unwritten children in world space, and the painter centers the text in that child's unchanged bounds.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/Stoat.tsx, apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx, apps/guide-stoat/src/steps/17-presets/edits.ts
- size: design
- cause: caption geometry stored independently of the box
- confidence: sure

## A single Show Only or Lock Only click creates several undo steps
- where: apps/guide-stoat/src/steps/17-presets/TreePanel.tsx:42 (TreePanel)
- scenario: Alt-click the visibility checkbox for Start with the other boxes showing → LayerList delivers several changed flags in one callback, and each setter records a separate edit. One Undo restores only part of the state that the click changed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: multi-row edit applied outside a scene batch
- confidence: sure

## The dispatch log discards the first dispatch when switching canvas scopes
- where: apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx:80 (DispatchLog)
- scenario: With the main canvas active, perform a bound pointer gesture in the overview to activate it → its dispatcher can record the activating event before the log effect subscribes, and the effect starts at the end of that trace, skipping the record. Returning to a prior scope also skips any entries recorded there since the last subscription.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cursor initialized to the tail on every trace attachment
- confidence: likely

## Open can replace the document while reporting that it failed
- where: apps/guide-stoat/src/steps/17-presets/file.ts:24 (openFromFile)
- scenario: Open a scene document with a valid scene and paired history containing an operation unknown to chapter 17, such as a later guide chapter's custom operation → loadState replaces the scene and clears its undo history, strict history restore throws, and the status says “Could not open” even though the prior document has already been replaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: history restoration can throw after live scene replacement
- confidence: sure

## Nested box rows lose their indentation at the fourth level
- where: apps/guide-stoat/src/steps/17-presets/Stoat.css:84 (box list indentation)
- scenario: Repeatedly group an existing group with another box until a member has four ancestors → SelectionList emits data-depth="4" and the row appears flush with the root rows, while its shallower parents are indented.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/17-presets/SelectionList.tsx
- size: line
- cause: indentation rules stop at depth three
- confidence: sure

## Files read

apps/guide-stoat/src/steps/17-presets/ActionButton.tsx
apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx
apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx
apps/guide-stoat/src/steps/17-presets/HistoryPanel.tsx
apps/guide-stoat/src/steps/17-presets/PageCaption.tsx
apps/guide-stoat/src/steps/17-presets/SelectionList.tsx
apps/guide-stoat/src/steps/17-presets/Stoat.css
apps/guide-stoat/src/steps/17-presets/Stoat.tsx
apps/guide-stoat/src/steps/17-presets/TreePanel.tsx
apps/guide-stoat/src/steps/17-presets/arrange.ts
apps/guide-stoat/src/steps/17-presets/commands.ts
apps/guide-stoat/src/steps/17-presets/drawBox.ts
apps/guide-stoat/src/steps/17-presets/edits.ts
apps/guide-stoat/src/steps/17-presets/file.ts
apps/guide-stoat/src/steps/17-presets/menus.ts
apps/guide-stoat/src/steps/17-presets/paint.ts
apps/guide-stoat/src/steps/17-presets/preset.ts
apps/guide-stoat/src/steps/17-presets/tools.ts

<!-- done: 9 findings, files read: 18 -->
