## Portal host subscriptions miss attributes inside open shadow roots
- where: packages/gestures/src/ui/fixedSeat.ts:34 (subscribePortalHosts)
- scenario: A trigger inside an open shadow root initially portals to the body. An ancestor inside that root gains data-wzl-portal-host. nearestPortalHost can now find that ancestor, but the observer on the document never sees the mutation, so a subscriber keeps the stale seat.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: document observation does not cross shadow roots
- confidence: sure

## Moving a tracked element between documents can strand a held pointer
- where: packages/gestures/src/ui/heldPointers.ts:71 (attach)
- scenario: Press pointer A, move the tracked element to another document, and start pointer B there before lifting A in the original document. The second down removes the old document's listeners while retaining A in the map. Releasing both pointers leaves count() at 1.
- evidence: read
- severity: low
- fix:
- size: function
- cause: document listener migration retains holds from the old document
- confidence: sure

## A fractional layout box can be scaled to its rounded offset and then treated as unscaled
- where: packages/gestures/src/ui/clientScale.ts:56 (clientScaleOf)
- scenario: An HTML box with a 20.3125px width and height has 20px offsets. A uniform transform sets both client dimensions to exactly 20px. The equality shortcut skips computed style and reports scale 1 rather than 20/20.3125, so clientToCanvas converts the pointer against the wrong layout dimensions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounded layout dimensions used as proof of no transform
- confidence: sure

## Firefox Ctrl+Alt punctuation shortcuts can be treated as AltGr typing
- where: packages/gestures/src/ui/fieldChord.ts:19 (typedWithAltGraph)
- scenario: In Firefox on Windows with a US keyboard, press Ctrl+Alt+Comma in a text input when AltGraph is reported for Ctrl+Alt. The key still reports its normal comma, but codeLetter and fixedKeyChar return undefined for Comma. fieldChord therefore withholds the chord from an inFields Ctrl+Alt+Comma binding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: punctuation keys have no baseline for distinguishing a chord from AltGr input
- confidence: likely

## Fixed seats misplace overlays under rotation or skew
- where: packages/gestures/src/ui/fixedSeat.ts:107 (fixedSeat)
- scenario: A themed portal host is rotated 90 degrees. A diagonal probe yields finite per-axis scales, but local horizontal movement maps to client vertical movement. Subtracting the origin and dividing by those scales places a ghost for a point directly right of the origin on the wrong axis.
- evidence: read
- severity: medium
- fix: consumers of fixedSeat
- size: design
- cause: diagonal probe and independent axis scales cannot invert cross-axis transforms
- confidence: sure

## A flattened subpixel element reports an unscaled axis
- where: packages/gestures/src/ui/clientScale.ts:24 (exactAxis)
- scenario: A visible 0.375px border-box separator has offsetWidth 0. Flatten it with scaleX(0) and clientScaleOf returns 1 on X because it refuses to resolve the positive computed width. The documented flattened-axis result is 0.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounded zero offset treated as an unknown layout size
- confidence: sure

## Host styles can turn fixed-seat probes into unmeasurable boxes
- where: packages/gestures/src/ui/fixedSeat.ts:82 (probeFixed)
- scenario: A portal host inside a translated or scaled containing block has a stylesheet rule that hides unrecognized direct children with display: none !important. The real overlay is exempt by class, but both probes are hidden despite their inline all: initial. Their rects are zero, so the overlay is placed as if its fixed origin were the viewport origin and its scale were one.
- evidence: read
- severity: low
- fix:
- size: line
- cause: measurement styles lose to author important declarations
- confidence: sure

## The pointerdown event contract incorrectly promises mutual exclusion with drag
- where: packages/gestures/src/ui/inputEvent.ts:132 (PointerDownEvent.stage)
- scenario: Bind an immediate selection action to pointerDown and a movement action to drag. Press and move beyond the threshold. The immediate action and the drag both fire on the same physical press, as PointerDownSpec specifies, even though PointerDownEvent tells consumers that the stage split prevents both bindings from firing.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/match.ts
- size: line
- cause: documentation conflates separate dispatch stages with gesture ownership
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

<!-- done: 8 findings, files read: 31 -->
