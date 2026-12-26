## Replaying a box insertion can put the replacement in a different container
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:40 (BoxInsert)
- scenario: Draw a box inside an entered group, leave the group, then adjust the insert through Last Operation. The insert replay passes the original container as ends.parent, but BoxInsert recomputes it from the current group and original start point, so the replacement can land on the page instead. A pinned destination that now refuses the insert should also cause the operation to decline.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pinned insert destination ignored
- confidence: sure

## A horizontal or vertical box drag creates a zero-area box
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:36 (BoxInsert)
- scenario: Use the Box tool and drag past the gesture threshold along a single axis. The insert action passes a rectangle with one zero dimension and leaves it to the insert dep to decline; BoxInsert instead inserts the degenerate box and label, selects it, and records an undo entry. A rectangular drag with no area should leave the scene and selection as they were.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing insert extent validation
- confidence: sure

## Stencil activation attempts to write to a locked boxes layer
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:52 (BoxInsert)
- scenario: Lock the boxes layer in Paint order and click a stencil, or drop one onto a canvas. The stencil handlers call the box insert dep directly, and BoxInsert submits an insert on the locked layer. The scene rejects that batch with a lock error. The attempted insert should decline cleanly before submitting an op.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hard-coded layer without admission check
- confidence: sure

## Escaping a stencil carry leaves an untracked pointer session on unmount
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:117 (StencilPalette)
- scenario: Press a stencil, cancel with Escape, and unmount the guide step before releasing the pointer. Escape removes the carry from live and starts a second document and window pointer session, which cleanup cannot cancel. That session retains the old row until a later pointer or blur event and can still arm a click swallow on release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: post-cancel session omitted from teardown
- confidence: sure

## Add chart can target a page hidden from the canvas
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:66 (useCommands)
- scenario: Fit the first page and hide its page node in Paint order. The app removes its paper and content from the canvas, but the page overlap calculation still sees the placed rectangle. Add chart stays enabled and inserts under that hidden page, so the new chart never appears until the page is shown. The in-view command should use a visible destination.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/chart.ts, apps/guide-stoat/src/steps/46-chart/Stoat.tsx
- size: function
- cause: geometric overlap used without a visibility check
- confidence: sure

## Paste starts a separate offset sequence when the user switches from the keyboard to the toolbar
- where: apps/guide-stoat/src/steps/46-chart/clipboard.ts:41 (useStoatClipboard)
- scenario: Copy one box, press Cmd/Ctrl+V on the canvas, then click Paste in the toolbar. The OS event advances the canvas ingestion adapter's paste run, while the toolbar advances the independent run in useClipboardOps. Each is the first paste of the same source for its own run, so the two copies overlap instead of the second advancing by another step.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/Stoat.tsx
- size: design
- cause: paste sequence split across entry points
- confidence: sure

## The overview keeps its panned view when New opens the same page layout
- where: apps/guide-stoat/src/steps/46-chart/Stoat.tsx:230 (StoatEditor)
- scenario: Pan the Overview with the Hand tool, then choose New while the opening document's two-page layout is still in place. New replaces the scene contents and refits the main canvas. The Overview keeps its panned position because its canvas and run bounds are unchanged, so it can omit pages of the new document.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overview fit ignores document replacement
- confidence: sure

## The narrowest sidebar cannot fit its overview when a vertical scrollbar is present
- where: apps/guide-stoat/src/steps/46-chart/Stoat.css:72 (.stoat-side)
- scenario: Use a browser with classic scrollbars, drag the sidebar down to its 240px minimum, and open a tab whose rows require vertical scrolling. The scrollbar consumes part of those 240px, but the overview canvas is still 240px wide. The sidebar overflows horizontally and the far edge of the overview is clipped at its initial scroll position.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/prefs.ts, apps/guide-stoat/src/steps/46-chart/Stoat.tsx
- size: line
- cause: sidebar minimum omits scrollbar space
- confidence: sure

## A pending color drag can recolor the replacement document
- where: apps/guide-stoat/src/steps/46-chart/BoxColorSlider.tsx:42 (BoxColorSlider)
- scenario: Start dragging the Start box's color slider while an Open file read is pending, then release after it loads a saved Stoat document with its own Start box. Open replaces the nodes in the same Scene and reuses the Start id. The slider's release reads that id afresh and writes the old drag's color to the new box. The gesture should end when its original node is replaced.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/Stoat.tsx, apps/guide-stoat/src/steps/46-chart/toolbars.tsx
- size: function
- cause: slider gesture identifies its target only by reused id
- confidence: likely

## Files read

apps/guide-stoat/src/steps/46-chart/BoxColorSlider.tsx
apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx
apps/guide-stoat/src/steps/46-chart/FrameReadout.tsx
apps/guide-stoat/src/steps/46-chart/Inspector.tsx
apps/guide-stoat/src/steps/46-chart/Panels.tsx
apps/guide-stoat/src/steps/46-chart/SelectionList.tsx
apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx
apps/guide-stoat/src/steps/46-chart/Stoat.css
apps/guide-stoat/src/steps/46-chart/Stoat.tsx
apps/guide-stoat/src/steps/46-chart/StylePanel.tsx
apps/guide-stoat/src/steps/46-chart/chart.ts
apps/guide-stoat/src/steps/46-chart/clipboard.ts
apps/guide-stoat/src/steps/46-chart/commands.ts
<!-- done: 9 findings, files read: 13 -->
