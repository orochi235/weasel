## Start's color slider stays interactive after Start is deleted
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:209 (StoatEditor)
- scenario: Select Start and delete it → the slider announces the first palette color and still accepts pointer and keyboard input, but setBoxColor returns without making an edit. The control should indicate that its target is unavailable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absent target shares the out-of-palette fallback
- confidence: sure

## Start's color slider throws when Start is locked
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:213 (StoatEditor)
- scenario: Lock Start or the boxes layer in Paint order and move the Start color slider → the callback calls setBoxColor, whose scene.update throws for a locked node. The slider should refuse the edit before it attempts a write.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing effective lock check
- confidence: sure

## Canceling a color drag can replace the original paint
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:212 (StoatEditor)
- scenario: Give Start a gradient in Style, drag the color slider, then cancel with Escape or a pointer cancellation → Slider sends the starting thumb value back to onInput, which writes palette color zero. Cancel should restore the gradient. The preview writes also go into undo history before the drag commits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a palette index drives committed writes and cannot represent the original paint
- confidence: sure

## The overview omits the resize constraint used by the main canvas
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:274 (StoatEditor)
- scenario: Shrink a box with the Select tool in the overview → its dispatcher uses default resize behavior, so the same shared box can be resized below the 60 by 40 minimum enforced on the main canvas. Both editable views should apply the stated box limit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selectTool options passed to only one canvas
- confidence: sure

## The dispatch log loses inputs when the active canvas changes
- where: apps/guide-stoat/src/steps/25-followers/DispatchLog.tsx:79 (DispatchLog)
- scenario: Switch from the main canvas to the overview by pressing there → the root dep changes to the overview's trace, but the new effect starts at the end of that trace. A matching press recorded before that effect is skipped, while records from the previous canvas stay visible. In a build that only traces while watched, the overview can also miss the press before the new watch starts.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.tsx
- size: design
- cause: post-render subscription to a trace selected by input scope
- confidence: likely

## Add box is offered for a locked lane
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:141 (StoatEditor)
- scenario: Lock the opening lane in Paint order while it has a free slot and invoke Add box → the enabled callback approves the operation, but the action tries to add a child to the locked lane and the scene rejects it. The action should be disabled with a reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts
- size: line
- cause: enabled checks capacity without checking the insertion parent's lock
- confidence: sure

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:108 (StoatEditor)
- scenario: Turn off a page's visibility checkbox in Paint order → the scene hides its content, but both canvas views still draw the white sheet and the main view still shows its caption. The page row's visibility control should also hide those visuals for that page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paper and caption render from the full placed-page list without checking visibility
- confidence: sure

## A short window can collapse the dispatch log to zero height
- where: apps/guide-stoat/src/steps/25-followers/Stoat.css:96 (.stoat-dispatches)
- scenario: Run a shortcut to populate the log and shorten the window until the toolbars, canvas and tool options take up the available body height → the log shrinks to zero. The enclosing step can scroll to the canvas, but there is no log viewport to scroll or read.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll area can collapse while the fixed canvas overflows its flex parent
- confidence: sure

## Files read

apps/guide-stoat/src/steps/25-followers/ActionButton.tsx
apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx
apps/guide-stoat/src/steps/25-followers/DispatchLog.tsx
apps/guide-stoat/src/steps/25-followers/GridField.tsx
apps/guide-stoat/src/steps/25-followers/HistoryPanel.tsx
apps/guide-stoat/src/steps/25-followers/PageCaption.tsx
apps/guide-stoat/src/steps/25-followers/Preferences.tsx
apps/guide-stoat/src/steps/25-followers/SelectionList.tsx
apps/guide-stoat/src/steps/25-followers/Stoat.css
apps/guide-stoat/src/steps/25-followers/Stoat.tsx
apps/guide-stoat/src/steps/25-followers/StylePanel.tsx
apps/guide-stoat/src/steps/25-followers/TreePanel.tsx
apps/guide-stoat/src/steps/25-followers/arrange.ts

<!-- done: 8 findings, files read: 13 -->
