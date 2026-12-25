## Add box remains enabled for a locked lane and throws
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:31 (canAddBox)
- scenario: Lock the empty lane in the tree panel, then press B or click Add box. The availability check sees four free slots and enables the action, but the first scene.add refuses to add under the locked parent. The command should be disabled with a reason.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: availability omits effective parent lock
- confidence: sure

## Add box reuses the label of a surviving box
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:43 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, and add another box. The surviving count is one, so the new box is also labeled Box 2. The generated number should distinguish the new box from the surviving one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: uses live count as next label number
- confidence: sure

## Connection drags snap to hidden boxes
- where: apps/guide-stoat/src/steps/23-containers/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Work in the tree panel, select Start, and drag its connection handle near Work's former center. The source still offers the hidden box's center and can show a snap mark there, but the canvas picker cannot connect to the hidden box. Hidden boxes should supply no connection targets.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: render order includes hidden nodes
- confidence: sure

## One locked box prevents Recolor from changing any unlocked box
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:61 (recolor)
- scenario: Lock Work in the tree panel and choose Recolor. The enabled command builds an update for Work along with the other boxes. The lock guard refuses that update and the batch fails, so the unlocked boxes keep their old fills with no status from the command. The command should either rotate the editable boxes or explain why the operation is unavailable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts
- size: function
- cause: locked nodes included in an atomic write
- confidence: sure

## The guide's scene example starts inside an array with no opening declaration
- where: apps/guide-stoat/src/steps/23-containers/document.ts:61 (create-stoat-scene snippet)
- scenario: Read the scene example in Chapter 23. Its include starts at the lane element inside CONTENT, printing comma-terminated array elements and a closing bracket without the array opener, then uses CONTENT in the scene options. The TypeScript example should include the declaration or present the excerpt with its surrounding array made explicit.
- evidence: read
- severity: low
- fix: docs/guide/content/23-containers-layout-and-pages.md
- size: line
- cause: snippet starts between array elements
- confidence: sure

## Files read

apps/guide-stoat/src/steps/23-containers/arrange.ts
apps/guide-stoat/src/steps/23-containers/centers.ts
apps/guide-stoat/src/steps/23-containers/commands.ts
apps/guide-stoat/src/steps/23-containers/connect.ts
apps/guide-stoat/src/steps/23-containers/document.ts
apps/guide-stoat/src/steps/23-containers/drawBox.ts
apps/guide-stoat/src/steps/23-containers/edits.ts
apps/guide-stoat/src/steps/23-containers/file.ts
apps/guide-stoat/src/steps/23-containers/handle.ts
apps/guide-stoat/src/steps/23-containers/lane.ts
apps/guide-stoat/src/steps/23-containers/menus.ts
apps/guide-stoat/src/steps/23-containers/pages.ts
apps/guide-stoat/src/steps/23-containers/paint.ts
apps/guide-stoat/src/steps/23-containers/prefs.ts
apps/guide-stoat/src/steps/23-containers/preset.ts
apps/guide-stoat/src/steps/23-containers/properties.ts
apps/guide-stoat/src/steps/23-containers/rulers.ts
apps/guide-stoat/src/steps/23-containers/tools.ts

<!-- done: 5 findings, files read: 18 -->
