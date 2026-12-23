## Scale can disappear when both displayed dimensions land on rounded layout sizes
- where: packages/gestures/src/ui/clientScale.ts:56 (clientScaleOf)
- scenario: A 10.25px square displayed under a scale of 40/41 has a 10px client rect and 10px offset sizes. The equality shortcut skips computed style and returns unit scale on both axes, so client-to-layout conversion misses the transform.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/clientScale.ts
- size: line
- cause: rounded dimensions used to rule out scaling
- confidence: sure

## Portal-host subscriptions miss changes inside open shadow roots
- where: packages/gestures/src/ui/fixedSeat.ts:35 (subscribePortalHosts)
- scenario: A surface inside an open shadow root caches its nearest portal host, then its shadow-internal wrapper gains data-wzl-portal-host. nearestPortalHost now picks the wrapper, but the document observer never reports that mutation, so the subscriber keeps its old answer.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/fixedSeat.ts
- size: design
- cause: document mutation observer excludes shadow trees
- confidence: sure

## A pointer held during document adoption can remain held indefinitely
- where: packages/gestures/src/ui/heldPointers.ts:74 (attach)
- scenario: Move a tracked element into another document during a touch press and release there. Release listeners remain on the old document until another down. Even after rebinding on a new press, the original touch ID remains in the map and can suppress hover until blur or teardown.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/heldPointers.ts
- size: design
- cause: document listeners rebind only on press and retain old holds
- confidence: likely

## A rotated portal host sends the drag ghost away from the pointer
- where: packages/gestures/src/ui/fixedSeat.ts:107 (fixedSeat)
- scenario: Start a UI drag inside a themed wrapper with transform: rotate(90deg). The diagonal probe moves left and down, so the function reports x = -1 and y = 1. A pointer move solely to the right requires changing the ghost's local top, but the returned conversion changes only its left, moving the ghost vertically instead.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/fixedSeat.ts, packages/ui/src/components/DragGhost/DragGhost.tsx, packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts, packages/labkit/src/loupe/lite/liteSeat.ts
- size: design
- cause: diagonal sampling and independent axis inversion omit cross-axis transforms
- confidence: sure

## Important child styles can disable both fixed-position probes
- where: packages/gestures/src/ui/fixedSeat.ts:82 (probeFixed)
- scenario: A themed flex wrapper has a direct-child rule setting position: relative !important. Both probe elements become in-flow children and their rectangles describe flex placement, while the portalled fixed element can be placed in a nested wrapper or use its own important positioning. The measured origin and scale then put the ghost at the wrong point.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/fixedSeat.ts
- size: function
- cause: probe geometry uses normal-priority inline declarations
- confidence: sure

## A modified crossing can leave hover UI visible over the wrong target
- where: packages/gestures/src/ui/match.ts:283 (matchSpec)
- scenario: An unmodified hover over a rect shows a preview, with a matching unmodified leave binding to clear it. Hold Shift and move onto empty canvas, then release Shift and move again. The crossing's modifiers reject the leave, and the next move's previous target is already empty, so cleanup is lost.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/inputEvent.ts, packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
- size: design
- cause: leave eligibility uses the outgoing move's modifiers instead of prior hover state
- confidence: sure

## Multitouch end records pass the public start matcher
- where: packages/gestures/src/ui/match.ts:295 (matchSpec)
- scenario: A consumer using matchSpec with pointer recognizer output receives a two-finger end record and matches it against a two-finger spec with the same modifiers. The result is true even though the record closes a gesture and carries no start geometry. Core routing avoids this by intercepting the end record before matching.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/match.ts
- size: line
- cause: multitouch arm tests finger count without testing end
- confidence: sure

## SVG descendants of an editable region escape typing ownership
- where: packages/gestures/src/ui/keyOwner.ts:27 (isEditableTarget)
- scenario: An editor contains an inline SVG with a focusable SVG descendant inside a contenteditable HTML wrapper. A key event targeted to that descendant has neither HTMLElement.isContentEditable nor a local contenteditable attribute. The ownership helper returns false even though the event is inside the editable region, allowing surrounding shortcuts to take it.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/keyOwner.ts
- size: function
- cause: editable fallback reads only the target's own attribute
- confidence: likely

## Blank MIME filters receive catch-all specificity
- where: packages/gestures/src/ui/specificity.ts:102 (exactRank)
- scenario: A drop binding for types [''] handles files with no reported MIME type and overlaps a generic drop binding. Both receive the same exact rank, so registration order can give the generic binding precedence. The blank filter does not accept a known type such as image/png and should rank as restrictive.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/specificity.ts
- size: line
- cause: empty MIME used as a proxy for whether a glob is universal
- confidence: sure

## A plain Ctrl+Alt chord on a punctuation key can be classified as typing
- where: packages/gestures/src/ui/fieldChord.ts:19 (typedWithAltGraph)
- scenario: In Firefox on Windows, where a plain Ctrl+Alt chord can report AltGraph, press Ctrl+Alt+[ on the US BracketLeft key in a field. The unchanged '[' has no base in either lookup, so the chord is treated as AltGr text and an inFields binding for it is skipped.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/fieldChord.ts
- size: function
- cause: an unknown punctuation baseline is treated as proof of a changed character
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

<!-- done: 10 findings, files read: 31 -->
