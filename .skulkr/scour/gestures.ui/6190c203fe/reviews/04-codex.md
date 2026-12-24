## Fractional layout can hide a real transform when both client sizes equal the rounded offsets
- where: packages/gestures/src/ui/clientScale.ts:56 (clientScaleOf)
- scenario: A 10.25px square is scaled by 10/10.25, yielding a 10px client box and 10px offsets. The equality shortcut skips computed style and returns scale 1 on both axes, so client-to-layout conversion uses the wrong distance.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/clientScale.ts
- size: function
- cause: treating rounded layout equality as exact
- confidence: sure

## The fixed seat cannot place a ghost under a rotated host
- where: packages/gestures/src/ui/fixedSeat.ts:108 (fixedSeat)
- scenario: A themed stage rotated 90 degrees hosts a drag ghost. Moving the pointer right requires changing the ghost's local top, but the public conversion only changes its local left, moving it vertically on screen.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/fixedSeat.ts, packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts, packages/ui/src/components/DragGhost/DragGhost.tsx, packages/labkit/src/loupe/lite/liteSeat.ts
- size: design
- cause: diagonal probe and per-axis scale discard cross-axis terms
- confidence: sure

## Portal host watchers miss theme changes inside open shadow roots
- where: packages/gestures/src/ui/fixedSeat.ts:37 (subscribePortalHosts)
- scenario: An overlay caches a portal host for a control inside an open shadow root. Adding the portal-host attribute to a closer ancestor inside that root changes nearestPortalHost, but the document observer never sees the shadow-tree mutation.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/fixedSeat.ts
- size: design
- cause: lookup crosses shadow boundaries while observation stays in the document tree
- confidence: sure

## Adopting a held element can leave old pointer IDs held in its new document
- where: packages/gestures/src/ui/heldPointers.ts:72 (attach)
- scenario: A touch begins on a tracked element, which moves into another document before the release there. The tracker stays on the old document until the next down and then carries the old touch ID over, so the next touch can end with the count still positive.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/heldPointers.ts
- size: function
- cause: old holds survive document migration
- confidence: likely

## Ctrl+Enter and Ctrl+Space on a select never reach page shortcuts
- where: packages/gestures/src/ui/keyOwner.ts:50 (activatesFocusedControl)
- scenario: A single-select has focus and the dispatcher has a Ctrl+Enter command. The unconditional select activation check makes focusedControlOwnsKey return true and the keyboard channel drops the command, even though the ownership contract leaves modifier chords available.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyOwner.ts
- size: function
- cause: activation checks ignore modifiers
- confidence: sure

## Windows and Linux auto legends show the Shift glyph instead of Shift
- where: packages/gestures/src/ui/keyLegendsFromMods.ts:74 (MOD_BY_PLATFORM)
- scenario: A Windows or Linux menu renders a default Mod+Shift+Z shortcut through formatShortcutParts. The Shift chip reads ⇧ although auto mode promises the platform's text label and formatShortcut on the same platform spells out Shift.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/keyLegendsFromMods.ts
- size: line
- cause: auto entries duplicate the symbol entries
- confidence: sure

## Firefox Ctrl+Alt punctuation chords can be mistaken for AltGr typing
- where: packages/gestures/src/ui/fieldChord.ts:16 (typedWithAltGraph)
- scenario: In Firefox on Windows, press a plain Ctrl+Alt+Semicolon chord on a US layout with a matching inFields binding. Firefox can report AltGraph for the two held modifiers, and the punctuation key has no base in either lookup. The classifier treats the semicolon as typed through AltGr and the keyboard channel rejects the binding at the field gate.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/fieldChord.ts
- size: function
- cause: missing baseline comparison for punctuation
- confidence: likely

## Press-end subscriptions can survive a release outside the window
- where: packages/gestures/src/ui/pointerEnd.ts:6 (onPointerEnd)
- scenario: Start a mouse press on a Prefs row, switch windows while holding it, and release in the other window. If the original document misses the release, its two capture listeners and Prefs press state remain until the next press or teardown. A missed release should clear the press when the window loses focus.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/pointerEnd.ts, packages/ui/src/components/Prefs/selection.ts
- size: design
- cause: end detection has no window-loss path
- confidence: likely

## Double-click binding documentation gives defaults as fixed thresholds
- where: packages/gestures/src/ui/spec.ts:152 (DoubleClickSpec)
- scenario: Set gestures.doubleClickMs to 800 and click twice 700ms apart at the same point. The dispatcher passes the setting to the recognizer, so the clicks can trigger a double-click binding despite the documented 600ms limit. The stated 8px limit is configurable in the same way.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/spec.ts
- size: line
- cause: documentation omits the threshold settings
- confidence: sure

## Files read

packages/gestures/src/ui/bodyClassification.ts
packages/gestures/src/ui/clientScale.ts
packages/gestures/src/ui/controlTarget.ts
packages/gestures/src/ui/domNode.ts
packages/gestures/src/ui/dragThreshold.ts
packages/gestures/src/ui/eventElement.ts
packages/gestures/src/ui/eventTaken.ts
packages/gestures/src/ui/fieldChord.ts
packages/gestures/src/ui/fixedSeat.ts
packages/gestures/src/ui/formatShortcut.ts
packages/gestures/src/ui/heldPointers.ts
packages/gestures/src/ui/historyKey.ts
packages/gestures/src/ui/ingestTypes.ts
packages/gestures/src/ui/inputEvent.ts
packages/gestures/src/ui/keyLegendFromCode.ts
packages/gestures/src/ui/keyLegendsFromMods.ts
packages/gestures/src/ui/keyLegendsFromShortcut.ts
packages/gestures/src/ui/keyLetter.ts
packages/gestures/src/ui/keyOwner.ts
packages/gestures/src/ui/keySugar.ts
packages/gestures/src/ui/match.ts
packages/gestures/src/ui/matchTarget.ts
packages/gestures/src/ui/ownElements.ts
packages/gestures/src/ui/phase.ts
packages/gestures/src/ui/platform.ts
packages/gestures/src/ui/pointerEnd.ts
packages/gestures/src/ui/pressButton.ts
packages/gestures/src/ui/spec.ts
packages/gestures/src/ui/specificity.ts
packages/gestures/src/ui/stylus.ts
packages/gestures/src/ui/usLayout.ts

<!-- done: 9 findings, files read: 31 -->
