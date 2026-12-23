## Portal host subscriptions miss theme changes inside shadow roots
- where: packages/gestures/src/ui/fixedSeat.ts:37 (subscribePortalHosts)
- scenario: A source inside an open shadow root gains a nearer portal host when its wrapper gets data-wzl-portal-host. nearestPortalHost finds the wrapper on a fresh lookup, but the observer on the document cannot see the shadow subtree, so a subscriber keeps the previous host.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: observation scope differs from lookup scope
- confidence: sure

## Fixed seating misplaces an overlay under rotation or skew
- where: packages/gestures/src/ui/fixedSeat.ts:108 (fixedSeat)
- scenario: A portal host inside a stage skewed with skewX(30deg) gives the diagonal probe an x displacement from both its top and left offsets. A pointer 100 client pixels directly to the right of the origin lands short of that point when the caller divides by the reported x scale. Placement needs the inverse of the two-axis transform.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: diagonal probe conflates cross-axis displacement with scale
- confidence: sure

## Moving a tracked element to another document can strand a held pointer
- where: packages/gestures/src/ui/heldPointers.ts:73 (attach)
- scenario: Press on a tracked element, move it into a same-origin iframe, and release in that iframe. The release listener stays on the old document until the next down, and the next down migrates the listener without discarding the old pointer ID. With a lifted touch, there may be no further move for that ID to clear the hold, leaving count positive after all pointers lift.
- evidence: read
- severity: low
- fix:
- size: function
- cause: migration occurs only on down and retains prior holds
- confidence: likely

## Rounded offset sizes can conceal a real CSS scale
- where: packages/gestures/src/ui/clientScale.ts:56 (clientScaleOf)
- scenario: A 12.5 CSS-pixel square scaled by 1.04 has a 13-pixel client rect and rounded 13-pixel offsets. Equality skips the computed-style measurement on both axes, so the helper reports identity rather than 1.04.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounded size equality bypasses fractional layout measurement
- confidence: sure

## A focused select blocks modified Enter and Space shortcuts
- where: packages/gestures/src/ui/keyOwner.ts:53 (activatesFocusedControl)
- scenario: Focus a select and press Ctrl+Enter for a page-level binding. The activation check claims Enter without inspecting Ctrl, so the keyboard dispatcher skips the binding, despite focusedControlOwnsKey documenting that modifier chords on a select reach the page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: activation check ignores chord modifiers
- confidence: sure

## A custom body kind ending in :selected cannot be targeted literally
- where: packages/gestures/src/ui/matchTarget.ts:55 (parseTargetSpec)
- scenario: An app supplies bodyKind 'app:selected' for a classifier's semantic label and uses 'kind:app:selected' to bind that kind. The matcher instead requires a selected body with kind 'app'. The public target and body kind types allow the name, and there is no literal kind form that can express the selection-agnostic match.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/spec.ts
- size: design
- cause: reserved suffix overlaps permitted kind names
- confidence: sure

## Multitouch termination samples match start specs
- where: packages/gestures/src/ui/match.ts:297 (matchSpec)
- scenario: Call the exported matcher with a two-finger multitouch cancellation sample and an unmodified two-finger spec. The matcher returns true since the finger counts and modifiers agree. The input event contract says an end sample starts nothing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: matcher checks the finger count without the end state
- confidence: sure

## Pointer-end listeners can survive a release in another window
- where: packages/gestures/src/ui/pointerEnd.ts:17 (onPointerEnd)
- scenario: Start a Prefs selection press, switch windows while holding the mouse, then release in the other window without returning to the form. The pressed document can receive neither pointerup nor pointercancel. Its listeners and the selection's pressed marker survive until a later press or unmount, while heldPointers already treats window blur as an end in this situation.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/selection.ts
- size: function
- cause: cleanup depends on terminal events reaching the pressed document
- confidence: likely

## AltGr detection mistakes ordinary Ctrl+Alt punctuation for typing
- where: packages/gestures/src/ui/fieldChord.ts:20 (typedWithAltGraph)
- scenario: On a US keyboard in Firefox on Windows, a Ctrl+Alt+Comma chord can report AltGraph with key ',' and code 'Comma'. The helper acknowledges that Firefox can report AltGraph for plain Ctrl+Alt, but knows no base character for Comma, so it strips the chord's modifiers as if a layout had typed an AltGr character. A Ctrl+Alt+Comma binding can therefore fail while the corresponding letter chord works.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: punctuation with unknown base character is assumed to be AltGr output
- confidence: likely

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
