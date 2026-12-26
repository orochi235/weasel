## Drawing inside an entered group inserts the box at the scene root
- where: apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:37 (BoxInsert)
- scenario: Double-click the initial group with Select, switch to Box, and draw inside it. The insert gesture resolves the entered group as its destination, but the box is inserted at the root. The new box stays behind when the group moves and falls outside the entered group's selection scope.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom insert hardcodes a root parent
- confidence: sure

## Box insertion ignores the declared label text
- where: apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:35 (BoxInsert)
- scenario: A caller following the guide's custom insert dep example passes `{ kind: 'box', label: 'Review' }` to the covered insert dep. The variant explicitly accepts the label, but the resulting child reads “Drawn”.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hardcoded label text
- confidence: sure

## Dispatch log hides Escape when it closes Arrange
- where: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:96 (DispatchLog)
- scenario: On the main canvas, open Arrange with A and close it with Escape. The dispatcher produces a handled record with `skipped: 'keymap'` and no matched bindings. The log drops it, concealing the input that closed the keymap. The log should retain handled inputs and show how they were handled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: matched bindings used as a proxy for handled input
- confidence: sure

## Dispatch log leaves the Space key blank
- where: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:13 (inputOf)
- scenario: Hold Space on the main canvas to temporarily switch to Hand. The held-key dispatch records the browser key value as a literal space, so the input heading displays only `keyHeld`. It should identify Space as the input that switched tools.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw whitespace key rendered in collapsing HTML text
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx
apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx
apps/guide-stoat/src/steps/20-schemas/GridField.tsx
apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx
apps/guide-stoat/src/steps/20-schemas/Stoat.css
apps/guide-stoat/src/steps/20-schemas/Stoat.tsx

<!-- done: 4 findings, files read: 6 -->
