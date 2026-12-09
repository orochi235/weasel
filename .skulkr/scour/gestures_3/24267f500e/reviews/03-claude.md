## CONTROL_SELECTOR omits keyboard-driven widget roles, so a host's keys swallow a custom slider's, combobox's or textbox's
- where: packages/gestures/src/ui/controlTarget.ts:4 (CONTROL_SELECTOR)
- scenario: a `<div role="slider" tabindex="0">` (or `role="spinbutton"`, `"combobox"`, `"textbox"`, `"searchbox"`, `"scrollbar"`, `"treeitem"`) inside a host that binds arrow keys or a press. The user focuses the slider and presses ArrowLeft: `isInControlWithin` returns false because none of those roles are in the selector, so the host's key handling also runs (nudging the canvas selection, say) while the slider moves. The doc comment promises "a host's press, click and keys never swallow its controls'". These widgets handle their own keys just as `[role="tab"]` or `[role="option"]` do, which the list already includes.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/controlTarget.ts
- size: line
- cause: incomplete role list
- confidence: likely

## A `<label>` is not treated as a control, so clicking label text both toggles its input and runs the host's press
- where: packages/gestures/src/ui/controlTarget.ts:4 (CONTROL_SELECTOR)
- scenario: a list row (the host) contains `<label><input type="checkbox"> Visible</label>`. A press on the text "Visible" targets the label. `closest(CONTROL_SELECTOR)` finds nothing, because `label` is not listed and the input is a child, not an ancestor. The host handles the press and click (selecting the row, starting a drag), and the browser's label activation also toggles the checkbox. What should happen: the press is left to the control the label activates, the same as a press on the checkbox itself.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/controlTarget.ts
- size: line
- cause: label activation not considered
- confidence: likely

## formatShortcut draws a leader step's `shift: 'optional'` as a required Shift
- where: packages/gestures/src/ui/formatShortcut.ts:69 (formatShortcut)
- scenario: `formatShortcut({ key: '2', leader: [{ label: 'Loupe', shortcut: { key: 'l', shift: 'optional' } }] }, { platform: 'windows' })`. The key's own `shift` is normalized to `b.shift === true`, but the leader's shortcuts go through `formatShortcutParts` unchanged. `keyLegendsFromShortcut` turns the optional shift into a `Shift` chip, and `formatShortcut` keeps only `.label`, which drops the optional flag. The string reads `Loupe ▸ 2` with the leader shown as needing Shift, though the doc says `shift: 'optional'` is treated as falsy. What it should do: normalize the leader's shortcuts the same way.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/formatShortcut.ts
- size: line
- cause: normalization applied to key only, not leader
- confidence: sure

## Files read
packages/gestures/src/recognizer/pressFacts.ts
packages/gestures/src/recognizer/recognizerModel.fixture.ts
packages/gestures/src/recognizer/samples.ts
packages/gestures/src/recognizer/thresholds.ts
packages/gestures/src/ui/bodyClassification.ts
packages/gestures/src/ui/clientScale.ts
packages/gestures/src/ui/controlTarget.ts
packages/gestures/src/ui/domNode.ts
packages/gestures/src/ui/dragThreshold.ts
packages/gestures/src/ui/fixedSeat.ts
packages/gestures/src/ui/formatShortcut.ts
packages/gestures/src/ui/heldPointers.ts
packages/gestures/src/ui/historyKey.ts
packages/gestures/src/ui/ingestTypes.ts

<!-- done: 3 findings, files read: 14 -->
