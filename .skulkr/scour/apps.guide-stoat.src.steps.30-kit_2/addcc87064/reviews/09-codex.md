## The overview crops pages as the document grows
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:167 (StoatEditor)
- scenario: Add three pages to the two-page starter. The five 600-unit pages span at least 3,000 units, so the default 10% minimum in fitViewToBounds makes the run at least 300 pixels wide in the 240-pixel overview. The centered fit cuts off both ends instead of showing all the pages.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: interactive zoom floor reused for overview fitting
- confidence: sure

## The main canvas can strand boxes made on the overview’s pasteboard
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:216 (StoatEditor)
- scenario: Pan the overview upward with the Hand tool, then use the Box tool there to draw a box entirely above the pages and their 200-unit margin. BoxInsert saves it as a pasteboard root in the shared scene. The main canvas clamps against the page run plus the fixed margin, so at working zoom it cannot pan up to the box for editing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pan bounds omit editable pasteboard content
- confidence: sure

## Opening a saved document carries over the previous document’s guides
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:163 (StoatEditor)
- scenario: Show the rulers, drag out a guide, and open a different Stoat file. Open replaces the scene and restores the file’s history, while the mounted ruler hook keeps the same guide store. The old guide still draws and attracts snapping in the newly opened document, even though the guide chapter specifies clearing guides on Open.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/rulers.ts, apps/guide-stoat/src/steps/27-clipboard/commands.ts, apps/guide-stoat/src/steps/27-clipboard/file.ts
- size: design
- cause: successful document loads bypass guide-store reset
- confidence: sure

## Undoing a box during a connection drag can leave an orphan link
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:88 (connectAction invoker onEnd)
- scenario: Draw a box and start a connection from its handle. While holding the drag, use a second pointer on the Undo toolbar button to remove that newly drawn box, then release on an existing box. The toolbar invokes Undo directly through the action registry, so the keyboard binding’s between-gestures restriction does not apply. The Connect action checks only the drop target at release and records an invisible follower whose source ID is absent. A release with a missing source should leave no link or history entry.
- evidence: read
- severity: low
- fix:
- size: line
- cause: source validated only at gesture start
- confidence: likely

## Files read

apps/guide-stoat/src/steps/30-kit/Stoat.tsx
apps/guide-stoat/src/steps/30-kit/StoatMenuBar.tsx
apps/guide-stoat/src/steps/30-kit/connect.ts

<!-- done: 4 findings, files read: 3 -->
