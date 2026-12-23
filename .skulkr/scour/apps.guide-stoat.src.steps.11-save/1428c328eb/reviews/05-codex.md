## A narrow frame puts the sidebar offscreen
- where: apps/guide-stoat/src/steps/11-save/Stoat.css:22 (.stoat-stage)
- scenario: Open the chapter in a 600px-wide frame. The 560px canvas stage and the 260px initial sidebar both refuse to shrink, so the sidebar extends past the frame and requires horizontal scrolling to reach. The chapter needs a layout that keeps the panels reachable within a narrow frame.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/11-save/Stoat.tsx
- size: design
- cause: fixed-width flex children without a narrow layout
- confidence: sure

## The color slider rescales its track during a drag
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:209 (StoatEditor)
- scenario: Recolor once so Start gets Done's gradient, then drag Start's color slider. The first palette preview changes the minimum from -1 to 0 immediately, shifting every intermediate palette stop under the pointer while the same gesture is in progress. The gesture should keep a stable mapping from pointer position to palette index.
- evidence: read
- severity: medium
- size: function
- cause: slider domain derived from live preview
- confidence: sure

## Saving during a color preview leaves that color outside the saved undo history
- where: apps/guide-stoat/src/steps/11-save/file.ts:18 (saveToFile)
- scenario: On a touchscreen, drag Start's color slider with one finger and tap Save with another before releasing the slider. The snapshot includes the preview written into the scene, but serializeHistory reads the main history engine while the Color entry is still in its open journal. Reopening the download leaves no Color entry to undo for that saved change, even if the original slider gesture was subsequently canceled.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts, apps/guide-stoat/src/steps/11-save/Stoat.tsx
- size: function
- cause: saving live scene state while an edit journal is open
- confidence: sure

## An earlier Open can overwrite a later Open
- where: apps/guide-stoat/src/steps/11-save/file.ts:28 (openFromFile)
- scenario: Choose a slow-reading file, then use Open again and choose a faster-reading file. If the second read completes first, the earlier read still replaces its scene and undo history when it resolves. The latest Open should own the loaded document and status.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts
- size: function
- cause: asynchronous loads have no request ownership
- confidence: sure

## Move group and Turn group move locked members
- where: apps/guide-stoat/src/steps/11-save/commands.ts:37 (canPoseGroup)
- scenario: Lock Work in Paint order while leaving its parent group unlocked, then choose Move group or Turn group. The command checks only the group's effective lock. Changing its frame changes Work's world position even though Work is locked. The command should refuse a transform affecting locked members.
- evidence: read
- severity: medium
- size: function
- cause: lock check omits affected descendants
- confidence: sure

## Open accepts later Stoat chapters' documents into a single fixed page
- where: apps/guide-stoat/src/steps/11-save/file.ts:28 (openFromFile)
- scenario: Save chapter 26's starting scene as its offered stoat.json and open it in chapter 11. The shared envelope accepts the scene, but chapter 11 keeps its own fixed page, pan bounds and fit target. Later, the box on page two, has no corresponding page view or fit command even though Open reports success. Chapter 11 should reject unsupported document layouts or render and navigate the imported pages.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/11-save/Stoat.tsx, apps/guide-stoat/src/steps/11-save/commands.ts
- size: design
- cause: envelope validation does not establish app compatibility
- confidence: likely

## Files read

apps/guide-stoat/src/steps/11-save/ActionButton.tsx
apps/guide-stoat/src/steps/11-save/HistoryPanel.tsx
apps/guide-stoat/src/steps/11-save/PageCaption.tsx
apps/guide-stoat/src/steps/11-save/SelectionList.tsx
apps/guide-stoat/src/steps/11-save/Stoat.css
apps/guide-stoat/src/steps/11-save/Stoat.tsx
apps/guide-stoat/src/steps/11-save/TreePanel.tsx
apps/guide-stoat/src/steps/11-save/commands.ts
apps/guide-stoat/src/steps/11-save/drawBox.ts
apps/guide-stoat/src/steps/11-save/edits.ts
apps/guide-stoat/src/steps/11-save/file.ts
apps/guide-stoat/src/steps/11-save/menus.ts
apps/guide-stoat/src/steps/11-save/paint.ts
<!-- done: 6 findings, files read: 13 -->
