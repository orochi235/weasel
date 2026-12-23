## The dispatch log omits inputs that matched no binding

- where: apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:77 (DispatchLog)
- scenario: Press an unbound key on the canvas → the dispatcher can record the input, but the log filters the record out, hiding the outcome readers need when diagnosing a shortcut that did nothing. The component describes itself as showing every input the dispatcher resolved.
- evidence: read
- severity: low
- size: line
- cause: nonempty match filter
- confidence: sure

## Panning the page caption off the right edge creates scrollable space

- where: apps/guide-stoat/src/steps/15-keys/Stoat.css:29 (.stoat-stage)
- scenario: At a wide layout where the entire canvas fits, pan the page's top-left corner toward or beyond the right edge → the translated absolutely positioned caption can extend the stage's scrollable overflow, exposing a scrollbar and letting the reader scroll past the canvas. The caption should clip at the stage boundary.
- evidence: read
- severity: low
- size: function
- cause: caption and narrow-canvas scrolling share an overflow container
- confidence: likely

## The box label stays centered in the original dimensions after resize

- where: apps/guide-stoat/src/steps/15-keys/drawBox.ts:68 (LABEL_PAINTER)
- scenario: Resize Start with the kit's handles from 120×80 to 60×40 → its label is still centered in its own 120×80 child rectangle, placing the text at the resized box's lower-right edge. The label should follow the resized box's center.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/drawBox.ts, apps/guide-stoat/src/steps/15-keys/Stoat.tsx, apps/guide-stoat/src/steps/15-keys/edits.ts
- size: design
- cause: independent fixed-size label poses
- confidence: likely

## Opening a generic scene document can replace Stoat with incompatible data

- where: apps/guide-stoat/src/steps/15-keys/file.ts:29 (openFromFile)
- scenario: Choose a valid Weasel scene document from another editor with a box-layer node whose data is null → the generic decoder checks the scene envelope and structure, then the editor loads it and its list or painter dereferences data.role. Open should reject incompatible scenes before replacing the current document.
- evidence: read
- severity: medium
- size: design
- cause: generic scene decoding substitutes for Stoat schema validation
- confidence: sure

## Recolor throws and rolls back when any box is locked

- where: apps/guide-stoat/src/steps/15-keys/edits.ts:49 (recolor)
- scenario: Lock Work in Paint order and invoke Edit → Recolor. The command remains enabled and includes Work in its fill rotation. The default adapter calls scene.update on the locked node, which throws and rolls back the entire edit. The menu should disable an unavailable rotation or run a rotation over editable boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/edits.ts, apps/guide-stoat/src/steps/15-keys/commands.ts
- size: function
- cause: rotation uses all boxes without a lock policy
- confidence: sure

## Add box stays available on a locked boxes layer

- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:155 (addBoxAction)
- scenario: Lock the boxes layer before the row is full → Add box still claims to be enabled. Pressing B or clicking the button attempts scene.add on that layer, which throws, and no box appears. The command should refuse with a lock reason before invoking the edit.
- evidence: read
- severity: medium
- size: line
- cause: enabled predicate checks capacity alone
- confidence: sure

## Opening another file leaves the old document's last history step on screen

- where: apps/guide-stoat/src/steps/15-keys/HistoryPanel.tsx:14 (HistoryPanel)
- scenario: Undo a recolor and then open a saved document with no history → the scene is loaded in place and the displayed history rows now belong to the opened file, but the last-step state still says “undo: Recolor” from the previous file. The readout should clear on document replacement.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/HistoryPanel.tsx, apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: function
- cause: last-step state follows scene identity across in-place loads
- confidence: likely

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

<!-- done: 7 findings, files read: 17 -->
