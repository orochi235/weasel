## A scaled fractional box can be mistaken for an unscaled box
- where: packages/gestures/src/ui/clientScale.ts:56 (clientScaleOf)
- scenario: A 100.25px-wide box rounded to offsetWidth 100 is scaled to 100 client pixels on X while Y is unchanged. Both dimensions equal their offsets, so the code skips computed style and returns x=1 where the conversion needs 100/100.25.
- evidence: read
- severity: low
- size: line
- cause: equality with rounded dimensions skips fractional measurement
- confidence: sure

## The held-pointer tracker carries stale pointers into a new document
- where: packages/gestures/src/ui/heldPointers.ts:69 (attach)
- scenario: Move a tracked element into a same-origin iframe while a touch is down, then press in the iframe with another pointer. Rebinding removes the original document's release handlers while keeping its held ID. Even after the second pointer releases, count stays positive and hover stays suppressed.
- evidence: read
- severity: medium
- size: function
- cause: document migration keeps the old document's pointer state
- confidence: likely

## Portal host changes inside open shadow roots leave cached overlay hosts stale
- where: packages/gestures/src/ui/fixedSeat.ts:37 (subscribePortalHosts)
- scenario: Put a tooltip anchor inside an open shadow root. After it mounts, add data-wzl-portal-host to its nearest internal wrapper. nearestPortalHost now returns the wrapper, but the document observer never sees the shadow-tree mutation. The tooltip's useAnchoredPortalHost subscription leaves its old container cached.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/fixedSeat.ts, packages/ui/src/overlays/portalHost.tsx
- size: design
- cause: document observation stops at shadow boundaries
- confidence: sure

## Fixed drag ghosts miss the pointer in rotated or skewed hosts
- where: packages/gestures/src/ui/fixedSeat.ts:108 (fixedSeat)
- scenario: Start a DragGhost inside a portal host transformed with rotate(90deg). A probe at (100,100) gives nonzero deltas on both axes, but an X-only pointer movement requires a local Y movement. Subtracting the origin and dividing each axis as fixedSeat directs moves the ghost in the wrong direction.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/fixedSeat.ts, packages/ui/src/components/DragGhost/DragGhost.tsx
- size: design
- cause: diagonal probes discard the transform's cross-axis terms
- confidence: sure

## The matcher accepts a multitouch termination as a new gesture match
- where: packages/gestures/src/ui/match.ts:295 (matchSpec)
- scenario: Pass the recognizer's two-finger termination sample with end: 'commit' to matchSpec with a two-finger binding. The match returns true even though this event is documented to start nothing. The dispatcher explicitly handles the termination before matching, so a consumer using the pure matcher directly gets a different answer.
- evidence: read
- severity: low
- size: line
- cause: multitouch matching checks kind and finger count but omits the end flag
- confidence: sure

## A focused select blocks modifier shortcuts using Space or Enter
- where: packages/gestures/src/ui/keyOwner.ts:50 (activatesFocusedControl)
- scenario: Bind Ctrl+Enter to a page action and press it while a native select is focused. focusedControlOwnsKey returns true through the unconditional select entry in ACTIVATED_BY_EITHER, so the routing keyboard channel returns before it can offer the chord. The helper explicitly reserves modifier chords on selects for page listeners.
- evidence: read
- severity: medium
- size: line
- cause: activation checks bypass the select modifier guard
- confidence: sure

## Author styles can override the geometry of fixed-seat probes
- where: packages/gestures/src/ui/fixedSeat.ts:79 (probeFixed)
- scenario: A portal host uses a scoped stylesheet rule setting position: relative !important on its direct children, or a reset sets inset: auto !important. The temporary probe is an ordinary direct child with normal inline declarations. Its rectangle measures the overridden layout and the resulting drag ghost is offset from the pointer.
- evidence: read
- severity: low
- size: function
- cause: probe geometry uses ordinary author declarations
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

<!-- done: 7 findings, files read: 31 -->
