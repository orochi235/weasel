## The dispatch log can skip the event that activates the other canvas
- where: apps/guide-stoat/src/steps/31-themes/DispatchLog.tsx:79 (DispatchLog)
- scenario: Use the main canvas, then press a selectable object in the overview. The root dep switches to the overview's trace, but the effect that watches it runs after the activation render. If the dispatch has already been recorded, the new cursor skips it. In a production build with no watcher on that trace, the event can go unrecorded in the first place. The input that switched canvases should appear alongside subsequent inputs.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/Stoat.tsx
- size: design
- cause: watches only the current trace and starts at its tail on each switch
- confidence: likely

## Finishing one touch carry removes the ghost for another live carry
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:83 (press)
- scenario: On a touchscreen, drag two stencil rows with two fingers and release one while holding the other still. Both touch presses start sessions, but finishing either clears the shared ghost. The remaining carry can still drop a stencil even though its ghost is gone. The palette should either admit only one carry or keep its remaining carry visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent pointer sessions with one shared ghost
- confidence: sure

## Releasing over the source after Escape can insert the canceled stencil
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:100 (press)
- scenario: Drag a stencil far enough to show its ghost, bring the held pointer back onto its row, press Escape, then release on the row. Escape tears down the session, so its release handler never arms click suppression. A click synthesized for the down and up on the same row runs the row's ingest handler and places a box. Canceling the carry should leave the scene alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression is armed only on normal carry completion
- confidence: likely

## The minimum sidebar width crops the overview canvas
- where: apps/guide-stoat/src/steps/31-themes/Stoat.css:79 (.stoat-side)
- scenario: Drag the seam to its supported 200px minimum. The overview canvas remains 240px wide, and the sidebar becomes a horizontal scroll container because overflow-y is auto. The right part of the fitted overview is out of sight until the sidebar is scrolled sideways, even on a wide screen. The overview should fit at every supported sidebar width.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/prefs.ts, apps/guide-stoat/src/steps/31-themes/Stoat.tsx
- size: design
- cause: sidebar minimum is smaller than its fixed-width overview
- confidence: sure

## A long box label pushes its page name outside the visible row
- where: apps/guide-stoat/src/steps/31-themes/Stoat.css:188 (.stoat-list-row)
- scenario: Use the box tool's Label option to give a box a long unbroken name, such as a pasted URL, and open Boxes. The name flex item retains its min-content width, so it pushes the page name past the visible sidebar width. A nested row reaches the problem sooner because indentation reduces the available width. The name should wrap or truncate within the row so its page remains visible.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the name flex item cannot shrink below its unbroken text
- confidence: likely

## Files read

apps/guide-stoat/src/steps/31-themes/ActionButton.tsx
apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx
apps/guide-stoat/src/steps/31-themes/CommandDialogs.tsx
apps/guide-stoat/src/steps/31-themes/DispatchLog.tsx
apps/guide-stoat/src/steps/31-themes/GridField.tsx
apps/guide-stoat/src/steps/31-themes/HistoryPanel.tsx
apps/guide-stoat/src/steps/31-themes/PageCaption.tsx
apps/guide-stoat/src/steps/31-themes/Panels.tsx
apps/guide-stoat/src/steps/31-themes/Preferences.tsx
apps/guide-stoat/src/steps/31-themes/SelectionList.tsx
apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
apps/guide-stoat/src/steps/31-themes/Stoat.css
<!-- done: 5 findings, files read: 12 -->
