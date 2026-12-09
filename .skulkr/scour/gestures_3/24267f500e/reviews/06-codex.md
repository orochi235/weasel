# gestures_3 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered press and sample facts, recognizer fixtures and thresholds, DOM targeting and placement, shortcut displays, held-pointer tracking, history keys, and MIME matching.

## Control detection skips slot ancestry inside a shadow tree

Medium severity. Confirmed by source inspection in `packages/gestures/src/ui/controlTarget.ts` at `composedParentOf` and `isInControlWithin`. The walk crosses from a shadow root to its host but follows a slotted element's light-DOM parent instead of its assigned slot. When a button in the shadow tree wraps a slot, a press on the slotted label can bypass the button in this check. A surrounding row or gesture surface can then handle a press intended for the control.

## Plain-text shortcuts render optional Shift on keymap leaders

Low severity. Confirmed by source inspection in `packages/gestures/src/ui/formatShortcut.ts` at `formatShortcut` and `formatShortcutParts`. The plain-text formatter drops optional Shift from the final key only. Leader keys still have their optional Shift legend, and the plain-text join discards the legend's optional flag. The resulting shortcut text presents Shift as required for the leader. Apply the same optional-modifier formatting to leader keys as to the final key.
