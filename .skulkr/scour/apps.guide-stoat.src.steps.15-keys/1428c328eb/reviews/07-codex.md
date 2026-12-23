## Recolor fails when a visible box is locked
- where: apps/guide-stoat/src/steps/15-keys/edits.ts:49 (recolor)
- scenario: Lock Work in Paint order and choose Edit → Recolor. The command remains available and includes a setData op for Work. The default adapter calls the lock-guarded scene.update, so the batch throws and rolls back. Recolor should refuse up front or rotate only the editable boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/commands.ts if the command refuses
- size: function
- cause: recolor includes locked nodes
- confidence: sure

## Add box stays enabled when the boxes layer is locked
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:161 (StoatEditor)
- scenario: Lock the boxes layer in Paint order while at least one row slot is free, then press B or click Add box. The slot-count check admits the command and scene.add throws on the locked layer. Both entry points should refuse with a lock reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/edits.ts
- size: function
- cause: action admission checks capacity alone
- confidence: sure

## Boxes’ own move applies the drag twice to selected descendants
- where: apps/guide-stoat/src/steps/15-keys/move.ts:47 (moveBoxesAction)
- scenario: Choose Boxes’ own move, select the opening group and Work with the Boxes list, and drag the selection 20 world units right. The group moves 20 and Work’s local pose moves another 20, carrying Work 40 while Done moves 20. A selected descendant should travel with its selected ancestor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: operands are translated without removing selected descendants
- confidence: sure

## Open accepts document data that Stoat’s painters cannot read
- where: apps/guide-stoat/src/steps/15-keys/file.ts:29 (openFromFile)
- scenario: Open a valid scene document envelope with a mark on the boxes layer whose data is null. The generic decoder validates the snapshot structure and permits null data. The generic type arguments perform no runtime check. Open installs the state, after which listedOf and the painters read data.role and throw outside the Open error handler. Reject the incompatible document before replacing the current scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic snapshot decoding skips application schema validation
- confidence: sure

## The dispatch log omits inputs that match no binding
- where: apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:77 (DispatchLog)
- scenario: Send a key with no matching binding while inspecting the active canvas. A dispatch record with zero matches is discarded, leaving the previous input at the top. The log should show the new input and its outcome, particularly when the reader is inspecting why no action ran.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the dispatch filter also requires a nonempty match list
- confidence: sure

## Files read

apps/guide-stoat/src/steps/15-keys/ActionButton.tsx
apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx
apps/guide-stoat/src/steps/15-keys/HistoryPanel.tsx
apps/guide-stoat/src/steps/15-keys/PageCaption.tsx
apps/guide-stoat/src/steps/15-keys/SelectionList.tsx
apps/guide-stoat/src/steps/15-keys/Stoat.css
apps/guide-stoat/src/steps/15-keys/Stoat.tsx
apps/guide-stoat/src/steps/15-keys/TreePanel.tsx
apps/guide-stoat/src/steps/15-keys/arrange.ts
apps/guide-stoat/src/steps/15-keys/bindings.ts
apps/guide-stoat/src/steps/15-keys/commands.ts
apps/guide-stoat/src/steps/15-keys/drawBox.ts
apps/guide-stoat/src/steps/15-keys/edits.ts
apps/guide-stoat/src/steps/15-keys/file.ts
apps/guide-stoat/src/steps/15-keys/menus.ts
apps/guide-stoat/src/steps/15-keys/move.ts
apps/guide-stoat/src/steps/15-keys/paint.ts
<!-- done: 5 findings, files read: 17 -->
