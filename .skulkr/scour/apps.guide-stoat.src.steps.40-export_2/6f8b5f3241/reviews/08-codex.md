## Connect snaps to centers that its drop cannot pick
- where: apps/guide-stoat/src/steps/40-export/connect.ts:76 (connectAction)
- scenario: Overlap two boxes so the rear box's center is covered by the front box while the front box's center is farther away. Connect from a third box and snap near the rear center. The overlay snaps to the rear center, but releasing links to the front box. Only centers whose box wins the drop pick should be offered, as the shared `boxCenters(boxAt)` source already supports.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/connect.ts
- size: line
- cause: snap source ignores the drop picker
- confidence: sure

## Zoom In zooms out after wheel zoom passes 400%
- where: apps/guide-stoat/src/steps/40-export/commands.ts:76 (useCommands)
- scenario: Wheel-zoom the main canvas past 400%, which its default viewport allows up to 800%, then click Zoom In. The command clamps the requested scale to 400%, shrinking the view. The toolbar and viewport should agree on the zoom range.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/commands.ts, apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: line
- cause: conflicting zoom limits
- confidence: sure

## A box can link to another box covered by the source
- where: apps/guide-stoat/src/steps/40-export/connect.ts:64 (connectAction)
- scenario: Put Start over part of Work and select Start. With snapping suspended, drag Start's connection handle back onto the overlapping portion of Start. The drop skips Start before picking and creates a link to the covered Work. A release over the source should create no link, as the preceding chapter's picker does.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/connect.ts
- size: function
- cause: the source is excluded before resolving the frontmost box
- confidence: sure

## Connecting from a replaced box can commit a link from its replacement
- where: apps/guide-stoat/src/steps/40-export/connect.ts:90 (connectAction)
- scenario: Hold a connect drag from Start and use the toolbar's New command with another pointer. Release on a box in the new document. The callback retains Start's old id and adds a link from the new Start, whose id is the same. If the source is deleted instead, the callback can add a link with a missing dependency. Ending should verify that the source is still the node that began the gesture.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/connect.ts
- size: function
- cause: source identity is kept by id alone
- confidence: likely

## A guide can make a valid connection drop do nothing
- where: apps/guide-stoat/src/steps/40-export/connect.ts:92 (connectAction)
- scenario: With Snap to Boxes enabled, release Connect just inside a destination box's edge while a nearby alignment line pulls the snapped endpoint outside the box. The drop only picks at the snapped position and silently does nothing. With angle constraint off, it should fall back to the box under the pointer when there is no box at the snapped endpoint, as the preceding chapter's Connect does.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/connect.ts
- size: function
- cause: drop omits the raw-position fallback
- confidence: likely

## PDF export stays enabled when the document has no pages
- where: apps/guide-stoat/src/steps/40-export/commands.ts:73 (useCommands)
- scenario: Open a saved Stoat document from Chapter 11, whose scene has no page nodes. SVG and PNG refuse immediately, but Pages as PDF is enabled. It passes an empty region list to the exporter and raises an export failure toast. The PDF command should report that there are no pages before invoking the exporter.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/commands.ts
- size: line
- cause: missing empty-page applicability check
- confidence: sure

## Add Page uses Letter when adding the first page to a page-less document
- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:157 (StoatEditor)
- scenario: Open a scene saved in Chapter 11 and click Add Page. With no existing page to copy, `usePages` inserts a portrait Letter page at 816 × 1056. The document's declared Add Page fallback is `PAGE_SIZE`, 600 × 300.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: line
- cause: document page size omitted from the page hook options
- confidence: sure

## The box color slider discards fill opacity
- where: apps/guide-stoat/src/steps/40-export/edits.ts:107 (boxWithColor)
- scenario: Load a box with the half-opacity fill used by the Chapter 36 color-control test and move the color slider. Its preview and commit replace the fill with an opaque solid. Using Paint on that same box preserves the half-opacity. Both controls should preserve it when changing color.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/edits.ts
- size: line
- cause: replacing the entire fill instead of updating its color
- confidence: sure

## The fixed canvas width pushes the sidebar outside the guide frame
- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:275 (StoatEditor)
- scenario: Open the chapter's 832-pixel-wide embed with default preferences. The main canvas takes 560 pixels and the non-shrinking sidebar takes 260 before the seam and app padding. The body overflows its frame. Widening the sidebar toward its allowed 480 pixels pushes more of its controls off screen. The canvas and layout should respond to the available width, as they do in the preceding large-document chapter.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx, apps/guide-stoat/src/steps/40-export/Stoat.css, apps/guide-stoat/src/steps/40-export/Panels.tsx, apps/guide-stoat/src/steps/40-export/commands.ts
- size: design
- cause: fixed canvas dimensions and an independently sized sidebar
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/Stoat.tsx
apps/guide-stoat/src/steps/40-export/commands.ts
apps/guide-stoat/src/steps/40-export/connect.ts
apps/guide-stoat/src/steps/40-export/document.ts
apps/guide-stoat/src/steps/40-export/drawBox.ts
apps/guide-stoat/src/steps/40-export/edits.ts

<!-- done: 9 findings, files read: 6 -->
