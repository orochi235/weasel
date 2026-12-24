## The Start color slider shows blue for fills outside its palette
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:212 (StoatEditor)
- scenario: Select Start and give it a custom color or a gradient in Style. colorIndexOf returns -1, but the slider displays and announces the first palette color as if Start were blue. The control should represent a fill with no palette match. It also presents the same actionable blue thumb after deleting Start, when edits have no target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unmatched and absent fills collapse to palette index zero
- confidence: sure

## Overview resize omits the main canvas's minimum box size
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:264 (StoatEditor)
- scenario: Select Start and resize it below 60 by 40 using the overview's selection handles. The overview writes the shared scene with the default resize behavior, while the same edit in the main canvas is clamped by DRAG_OPTIONS. The same box should have the same resize floor on both canvases.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selectTool options supplied to only one editable canvas
- confidence: sure

## The Start color slider throws when Start is locked
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:213 (StoatEditor)
- scenario: Lock Start, its page, or the boxes layer in Paint order, then move the Start color thumb. It stays enabled and calls setBoxColor, which calls scene.update. The scene's field edit rejects the inherited or direct lock by throwing. The control should refuse the interaction without throwing.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts
- size: line
- cause: direct slider mutation skips the scene lock check
- confidence: sure

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:108 (StoatEditor)
- scenario: Turn off visibility for Page 1 in Paint order. Its scene contents disappear, but the app still paints its white sheet in both canvases and shows its caption in the main canvas. The visibility toggle should also govern these visual representations of the page. The same mismatch applies when hiding the page run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placed pages feed paper and captions without checking scene visibility
- confidence: sure

## The dispatch log can skip the first input after switching canvases
- where: apps/guide-stoat/src/steps/25-followers/DispatchLog.tsx:79 (DispatchLog)
- scenario: Scroll to zoom on the overview while the main canvas is active, or return to the main canvas with a wheel gesture. The wheel event activates the other scope and dispatches before the effect subscribes to its trace. If the trace already recorded that event, since(0).cursor skips it. If the trace was unwatched and recording was disabled, the event never enters it. The log should include the input that changed the active canvas.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.tsx
- size: design
- cause: trace subscriptions follow active scope after dispatch and discard buffered entries
- confidence: likely

## Add box remains enabled for a locked lane
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:141 (StoatEditor)
- scenario: With a slot free, lock the Lane in Paint order, then click Add box or press B. The action's enabled predicate still accepts because it checks only lane existence and capacity. The scene rejects adding a child under the locked lane with an exception instead of the action reporting a disabled reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts
- size: line
- cause: action eligibility omits effective lane lock
- confidence: sure

## Canceling a Start color drag leaves an undo entry open
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:213 (StoatEditor)
- scenario: Drag the Start slider to another color and cancel with Escape. The slider's rollback sends the starting value through onInput, so both the preview and rollback are recorded as coalesced scene edits. Cancellation calls onCancel instead of onChange, so Stoat never seals the entry. The next Start color edit can fold into that canceled drag's entry. A canceled drag should leave neither an undo step nor an open coalescing group.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts
- size: design
- cause: preview writes go straight to history and sealing is commit-only
- confidence: likely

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

<!-- done: 7 findings, files read: 13 -->
