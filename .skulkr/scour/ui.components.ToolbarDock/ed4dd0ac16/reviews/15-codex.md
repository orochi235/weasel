## The release of one finger can swallow another finger's tap
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:135 (barRun)
- scenario: Drag a toolbar with one finger, then press a workspace button with a second finger before releasing the drag. If the button's tap click arrives first after the drag ends, the unfiltered click suppressor consumes it. The second press has already happened, so it cannot disarm the suppressor. Only the drag pointer's click should be consumed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: click suppression omits the press pointer ID
- confidence: sure

## An empty dock strip can steal drops from a visible dock in a short workspace
- where: packages/ui/src/components/ToolbarDock/floatingLayer.tsx:60 (stripAt)
- scenario: In an 80px-high embedded dock with occupied top and bottom docks 36px tall and a second, empty top dock, the 12px strip starts at y=36 and ends at y=48. The bottom row starts at y=44. Releasing a bar allowed in both over y=46 lands in the empty top dock because tearStep tests the strip first. The strip should stay clear of the occupied row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css, packages/ui/src/components/ToolbarDock/dockTear.ts
- size: design
- cause: strip offsets never reserve space for the opposing occupied dock
- confidence: sure

## A torn-off toolbar snaps back to its source throughout a valid drop preview
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:185 (tearStep)
- scenario: Tear a floatable bar off a top row, then drag it onto an allowed left column and hold. The valid drop clears the floating place, so ToolbarDock immediately puts the bar back in its original top slot while the mark is on the left. A lifted bar should keep following the pointer until release while showing the destination mark.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: a valid target suppresses floating when the source row still exists
- confidence: sure

## A gesture can commit a move for a toolbar whose host has hidden it
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:138 (barRun)
- scenario: Start dragging a docked bar, then have the app replace its DockBar object with one whose render returns null, keeping its ID as recommended to preserve layout. The drag remains live and can commit a move into a different dock on release, so the bar reappears in the wrong place when shown again. Losing the rendered drag source should cancel the gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: liveness checks the offered ID but omits the rendered drag source
- confidence: sure

## A keyboard move can restore focus into a nested dock
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)
- scenario: A custom outer bar renders a nested movable ToolbarDock followed by its own useDockHandle control. Move the outer bar to another dock with Alt+arrows on its control. The outer slot moves and loses focus, then querySelector finds the inner dock's handle first. Subsequent shortcuts move the inner bar. Focus should return to the outer bar's handle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: focus lookup descends across dock ownership boundaries
- confidence: sure

## Alt+Enter advertises a return to dock for a floating-only toolbar
- where: packages/ui/src/components/ToolbarDock/dockContext.ts:51 (useDockHandle)
- scenario: Offer a toolbar with float true and an empty docks list, the supported floating-only configuration. Its handle advertises Alt+Enter, and the key handler consumes it, but homeTarget has no dock and the command can never act. The shortcut should only be advertised and claimed where the toggle can act.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx, packages/ui/src/components/ToolbarDock/useDockDrag.ts
- size: design
- cause: shortcut availability follows float permission alone
- confidence: sure

## The test harness makes every empty dock drop strip a point at the origin
- where: packages/ui/src/components/ToolbarDock/testing/dockHarness.tsx:34 (box)
- scenario: Mount Harness with an occupied top dock and an empty left dock, then use press and release over the left strip below the top row. The strip has no data-dock ancestor and the mock returns a zero rectangle, so the actual empty-dock drag path cannot be exercised at its documented edge. The mock should assign strips usable rectangles in the same fake geometry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mock geometry omits empty drop strips
- confidence: sure

## Tearing a bar off a squeezed row lets neighboring bars shift under the pointer
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:87 (.hold)
- scenario: Two equal toolbars with natural widths of 300px share a 300px top row, each squeezed to about 150px. Lifting one replaces its 300px intrinsic flex basis with a 150px placeholder but leaves the placeholder's slot shrinkable. The next flex pass can give the held slot roughly 100px and the other bar roughly 200px, moving the measured drop positions. The lifted slot should keep the width it had at lift.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: held slots still participate in flex shrink
- confidence: likely

## Hidden toolbars in a same-origin iframe still count as drawn
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:72 (isDrawn)
- scenario: Portal a ToolbarDock into a same-origin iframe from the parent React tree. A bar rendering a component that returns null leaves an empty dock host. Its host is an element of the frame, so the parent realm's instanceof Element fails and the empty bar is counted as drawn. Keyboard traversal can then count a hidden slot as a move, and pointer dragging can omit the drop strip for an otherwise empty dock.
- evidence: read
- severity: low
- fix:
- size: line
- cause: DOM node detection uses the calling realm's constructor
- confidence: sure

## Files read

packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
packages/ui/src/components/ToolbarDock/ToolbarDock.stories.module.css
packages/ui/src/components/ToolbarDock/ToolbarDock.stories.tsx
packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
packages/ui/src/components/ToolbarDock/dockContext.ts
packages/ui/src/components/ToolbarDock/dockDrop.ts
packages/ui/src/components/ToolbarDock/dockPointer.ts
packages/ui/src/components/ToolbarDock/dockTear.ts
packages/ui/src/components/ToolbarDock/floatingLayer.tsx
packages/ui/src/components/ToolbarDock/index.ts
packages/ui/src/components/ToolbarDock/layout.ts
packages/ui/src/components/ToolbarDock/testing/dockHarness.tsx
packages/ui/src/components/ToolbarDock/useDockDrag.ts

<!-- done: 9 findings, files read: 13 -->
