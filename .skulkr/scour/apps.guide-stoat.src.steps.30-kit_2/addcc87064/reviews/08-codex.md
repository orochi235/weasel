## The overview clips the outer pages of an ordinary page run
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:167 (StoatEditor)
- scenario: Use Edit → Add page until the document has five pages. The 600-unit pages need at least 300 screen pixels side by side at the fit helper's default 10% minimum, even before gaps. The overview is only 240 pixels wide, so its automatic fit centers the run with the outer pages clipped. The overview should fit the whole run after adding pages.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: line
- cause: overview fit inherits the general zoom floor
- confidence: sure

## Ruler guides are missing from overview rendering and snapping
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:253 (StoatEditor)
- scenario: Drag a guide out of a main ruler over a page with Snap enabled, then move a box near that guide using the overview. The overview neither draws the guide nor uses it as a snap target. An edit of the same document in the main canvas sees and snaps to the guide, including with the ruler strips hidden.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: line
- cause: the shared feature list omits the guide preset
- confidence: sure

## Releasing a connection can add a link whose source was removed
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:88 (connectAction onEnd)
- scenario: Open a saved document whose file read is still pending, then start a connection from a box absent in that saved document. If Open replaces the scene contents before the pointer is released over a box still present, the drag uses the old source ID and the live destination. The scene accepts the missing dependency, so the action adds an invisible link and a Connect undo entry. The drag should stop without writing when its source disappears.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/connect.ts
- size: line
- cause: only the destination is validated at release
- confidence: likely

## Files read

apps/guide-stoat/src/steps/30-kit/Stoat.tsx
apps/guide-stoat/src/steps/30-kit/StoatMenuBar.tsx
apps/guide-stoat/src/steps/30-kit/connect.ts

<!-- done: 3 findings, files read: 3 -->
