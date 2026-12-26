## Sidebar limits omit the resize handle's border
- where: apps/guide-stoat/src/steps/30-kit/sideFit.ts:33 (useSideFit)
- scenario: In the standalone chapter, set the sidebar to its frame-limited maximum with End. The fit subtracts 4px for the separator, which has a 4px content width plus a 1px border in ResizeHandle.module.css. The canvas gets 159px where the fit promises 160px. At the side-by-side cutoff the same error keeps the separator and sidebar beside the canvas one pixel past the point where the panels should stack.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ResizeHandle/ResizeHandle.module.css
- size: line
- cause: content width used as outer width
- confidence: sure

## Sidebar limits go stale when scrollbar width changes in place
- where: apps/guide-stoat/src/steps/30-kit/sideFit.ts:32 (useSideFit)
- scenario: With a frame-limited wide sidebar on macOS, change Show scroll bars from overlay behavior to Always without resizing the frame. The sidebar can gain a classic scrollbar gutter, but the effect only depends on bodyWidth. The new gutter takes pixels from the canvas while the old maximum and stacking threshold stay in effect. The fit should respond to the actual sidebar chrome changing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sidebar overhead sampled only on body width changes
- confidence: likely

## A file status update can wrap the toolbar dock and move the canvas
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:126 (FileBar)
- scenario: In a frame just wide enough for the top row with a blank status, open a document or paste content that reports omissions. Bar.Readout draws the status at its unwrapped text width. This grows the File bar's preferred width, so the wrapping dock can move File to a second line and shift the workspace below it. The status should report the result without moving the workspace, as the example claims.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.css
- size: function
- cause: variable-width status inside wrapping dock
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/menus.ts
apps/guide-stoat/src/steps/30-kit/prefs.ts
apps/guide-stoat/src/steps/30-kit/preset.ts
apps/guide-stoat/src/steps/30-kit/shell.ts
apps/guide-stoat/src/steps/30-kit/sideFit.ts
apps/guide-stoat/src/steps/30-kit/toolbars.tsx

<!-- done: 3 findings, files read: 6 -->
