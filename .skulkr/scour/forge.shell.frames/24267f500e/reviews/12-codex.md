## Flattening removes author-styled scrollbars in shadow components
- where: packages/forge/src/shell/captureFlat.ts:28 (FLAT_PSEUDOS)
- scenario: A component's shadow stylesheet draws a wide colored scrollbar with Chromium's scrollbar pseudo-elements. Flattening drops the stylesheet and records none of those parts. The picture uses default scrollbar paint and can lay out the scroller's contents in a different width.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/capturePseudos.ts, packages/forge/src/shell/captureShadow.ts
- size: design
- cause: missing scrollbar parts
- confidence: sure

## A scrolled nowrap textarea can be pictured with wrapped lines
- where: packages/forge/src/shell/captureControls.ts:56 (fillStandIn)
- scenario: Scroll a multiline textarea with wrap="off" vertically past its first long line. The stand-in puts the value in a generic block that uses the inherited white-space style. The wrap attribute has no meaning on that block, so the native control's unwrapped layout can become wrapped and the same scroll offset shows different text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: native wrapping mode is lost in the stand-in
- confidence: likely

## Important inline animation longhands can survive the capture freeze
- where: packages/forge/src/shell/captureMotion.ts:42 (holdFrame)
- scenario: A light-DOM element runs a keyframe animation with only animation-name and animation-duration set inline and important. Reading the animation shorthand's priority returns empty because its other longhands are absent. The capture-wide stop rule loses to those inline declarations, so the export can start the animation again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shorthand-only priority check
- confidence: sure

## Nested scrollers can change the stacking order of overlapping children
- where: packages/forge/src/shell/captureScroll.ts:138 (movedBy)
- scenario: In a scrolled panel, an early relatively positioned row with automatic z-index contains a positioned badge with positive z-index that overlaps a later row. Live the badge paints above the later row. Applying translate separately to the copied rows makes each row its own stacking context, trapping the badge below the later row.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scroll emulation creates stacking contexts
- confidence: sure

## Sticky generated headers are moved as ordinary scrolled content
- where: packages/forge/src/shell/captureScroll.ts:76 (pseudosOf)
- scenario: A panel uses a block ::before with position:sticky and top:0 as a header. Scroll the panel far enough to stick the header. The copy keeps the pseudo-element sticky and translates it by the full negative scroll offset, so the header disappears instead of staying at the top of the panel.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureMeasure.ts
- size: design
- cause: pseudo moves omit sticky displacement
- confidence: sure

## Painted scrollbars reset to the start while their content shows a later position
- where: packages/forge/src/shell/captureScroll.ts:175 (keepScroll)
- scenario: Scroll a nested panel with a visible native vertical scrollbar halfway down. The copied panel keeps its overflow and gets translated children, but its own scrollTop begins at zero in the SVG. Its scrollbar thumb shows the start while the content shows the middle.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: emulation moves content without emulating the thumb
- confidence: sure

## Fixed and absolute generated boxes can be carried along by a copied scrolled row
- where: packages/forge/src/shell/captureScroll.ts:77 (pseudosOf)
- scenario: A static row in an overflow panel has a fixed ::after badge. The live badge is positioned relative to the viewport and stays put when the panel scrolls. The copied row gets a translate that makes it the badge's fixed containing block. The walk declines to handle the row's pseudo-elements once the row itself is moving, so the badge is repositioned and can also become clipped.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureMeasure.ts
- size: design
- cause: escaped pseudo-elements are outside the move model
- confidence: sure

## Sticky offsets use viewport axes in rotated scrollers
- where: packages/forge/src/shell/captureMeasure.ts:52 (stuckOffset)
- scenario: Rotate a nested overflow panel 90 degrees and scroll its sticky header vertically in the panel's local coordinates. Its measured sticky displacement is horizontal in viewport coordinates. Dividing by the axis-aligned bounding box's scale estimate leaves it horizontal and the copy applies it horizontally in the panel's local coordinates, so the header lands in the wrong place.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coordinate conversion omits rotation
- confidence: sure

## Moving a modal drops its descendant-dependent sibling styling
- where: packages/forge/src/shell/captureShadow.ts:109 (topLayerPlace)
- scenario: A story uses .wrapper:has(dialog:modal .error) to change a sibling's paint while its modal shows an error. The modal's old position holds an empty dialog and the error only exists in the copy outside the wrapper. Rewriting :modal to match the mark therefore cannot make the wrapper's selector match in the image.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the selector stand-in omits descendants
- confidence: sure

## Overlapping shadow popovers can be pictured in reverse opening order
- where: packages/forge/src/shell/captureTopLayer.ts:38 (topLayerOrder)
- scenario: Two overlapping manual popovers inside an open shadow root are opened in reverse DOM order. The window's beforetoggle listener never hears their opening and the hit-test fallback applies only to modals. The copy paints them in DOM order, placing the earlier-opened panel above the later one.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts
- size: design
- cause: shadow openings are untracked
- confidence: sure

## Long-running workshops retain hot update revisions indefinitely
- where: packages/forge/src/shell/followEdits.ts:48 (pendingEdits)
- scenario: Keep the workshop open while editing a story dependency that accepts its updates through React Fast Refresh. A forge:story event records each edit in named, but an update accepted by the component never names the importers module and the revision stays in the map. Updates that do reach importers also accumulate forever in announced, even after their importer has arrived.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: revision bookkeeping has no retirement policy
- confidence: sure

## Frame handoff discards actions queued before initialization
- where: packages/forge/src/shell/frameLink.ts:346 (adopt)
- scenario: While the first ready is waiting on the description or deep-link config, the trial's action button queues a press in its view. If that view remounts and hands off its ready link before init, the adopting view has a new presses ref. Its init drains only that new ref, leaving the old view's press behind even though the frame and trial survived.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/FrameView.tsx
- size: design
- cause: pre-init queue is owned by the replaced view
- confidence: likely

## Replacing a scrolled text control changes rules that style its siblings
- where: packages/forge/src/shell/captureShadow.ts:82 (copyElement)
- scenario: A story styles a label with input + label. After the input is scrolled horizontally, capture swaps it for fg-control. The label is still styled by the live stylesheet, but its preceding sibling no longer matches input, so the label loses the rule in the picture.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureControls.ts
- size: design
- cause: a painted stand-in replaces the selector subject
- confidence: sure

## An earlier action rejection can overwrite the current render fault
- where: packages/forge/src/shell/frameLink.ts:243 (receive)
- scenario: Start an async config action, change a knob so the frame's next render throws, then let the original action reject. The action fault has no input sequence and passes the stale-fault check. It replaces the actual render error with the action's message and reports that message as the reason the story and its audits cannot run.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/storySession.tsx
- size: function
- cause: asynchronous action faults are accepted over an active render fault
- confidence: sure

## Breadcrumbs can collapse a negative example into a positive title
- where: packages/forge/src/shell/breadcrumb.ts:11 (restatesTitle)
- scenario: A story titled Controls/Offset 2 is named Offset -2. The gap pattern removes both the space and minus between the letter and digit, treating the two strings as equivalent. The breadcrumb ends in Offset 2 and loses the actual story name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: word-gap matching consumes unary minus
- confidence: sure

## Files read

packages/forge/src/shell/breadcrumb.ts
packages/forge/src/shell/captureBaseline.ts
packages/forge/src/shell/captureControls.ts
packages/forge/src/shell/captureFlat.ts
packages/forge/src/shell/captureLive.ts
packages/forge/src/shell/captureMeasure.ts
packages/forge/src/shell/captureMotion.ts
packages/forge/src/shell/capturePicture.fixture.ts
packages/forge/src/shell/capturePseudos.ts
packages/forge/src/shell/captureReplaced.ts
packages/forge/src/shell/captureScroll.ts
packages/forge/src/shell/captureShadow.ts
packages/forge/src/shell/captureSheets.ts
packages/forge/src/shell/captureTopLayer.ts
packages/forge/src/shell/checkShellConfig.ts
packages/forge/src/shell/dependencies.ts
packages/forge/src/shell/documentInstrument.tsx
packages/forge/src/shell/followEdits.ts
packages/forge/src/shell/frameActions.ts
packages/forge/src/shell/frameLink.ts
packages/forge/src/shell/framePool.ts

<!-- done: 15 findings, files read: 21 -->
