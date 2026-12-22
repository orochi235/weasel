## Hover change callbacks miss changes under a stationary pointer
- where: packages/core/src/domains/chrome-caps/useHoverTracking.ts:39 (useHoverTracking)
- scenario: Hover node A, then delete it with the keyboard without moving the pointer. The next getHover() returns null from a fresh pick, but the subscriber still has A because the callback runs only on pointer events and ref/effect resets. The getter and change callback should report the same hover transitions.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fresh reads bypass the hover notification state
- confidence: sure

## Replacing a handler leaves its old MIME admission live
- where: packages/core/src/domains/ingestion/contentHandlers.ts:140 (registerContentHandler)
- scenario: Hot-replace a handler for application/x-old with one for application/x-new under the same id. The discovered handler changes immediately, but if the old registration owner relies on replacement to displace it, application/x-old continues materializing as a string flavor and the old entry stays retained through REGISTERED until its disposer runs. The replaced registration's admissions should end when it is displaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement deletes registry entries without retiring their admission leases
- confidence: sure

## Cancelling the file picker can leave its promise and input pending
- where: packages/core/src/domains/ingestion/openFilePicker.ts:33 (openFilePicker)
- scenario: Follow the IngestionDemo button on a browser or embedded WebView without the file input cancel event and dismiss the chooser. No change or cancel listener fires, so the awaited call never returns and the hidden input remains attached on every attempt. Closing the dialog should resolve with an empty array and remove the input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cancellation depends entirely on the cancel event
- confidence: sure

## Action eligibility selectors are bypassed on canvases without modes
- where: packages/core/src/domains/chrome-caps/useChromeCaps.ts:124 (useChromeCaps)
- scenario: Mount SceneCanvas without a modes registry and bind a custom action with eligible: { selection: { atLeast: 1 } }. With an empty selection the dispatcher accepts the binding because ruleCtx returns undefined and eligibility treats that as permission. The same selector used for chrome receives a normal-mode context and evaluates false. Selection-based eligibility should work independently of whether the app registers modes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rule context creation is gated on the optional mode reader
- confidence: sure

## A drag with unknown MIME can show an accepting cursor with zero handlers
- where: packages/core/src/domains/ingestion/contentHandlers.ts:213 (couldClaim)
- scenario: Keep the ingest action installed and disable all kit handlers using ingestion.kitHandlers: false, with no custom handlers. Drag an OS file whose MIME the browser withholds until drop. couldClaim accepts the hover item immediately, so the ingest action can claim dragover even though no dropped item can be handled. With no candidate handlers it should decline regardless of MIME.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unknown-MIME shortcut ignores the empty candidate set
- confidence: sure

## Path effects can route item edits to a source whose items they never draw
- where: packages/core/src/domains/pathEffects/effectSources.ts:29 (effectSourceFor)
- scenario: Use a text node with an effectItems painter as the first source of a hidden-source repeatAlong effect. The effect derives copies of the source outline via repeatAlongPath and never calls the items painter, yet effectSourceFor(scene, effectId, 'items') returns that text node and effectsShowing reports the effect as showing its items. The items route should answer null for an outline-only effect.
- evidence: read
- severity: low
- fix:
- size: line
- cause: item routing checks source painter capability without checking effect kind
- confidence: sure

## Files read

packages/core/src/domains/chrome-caps/conditions.ts
packages/core/src/domains/chrome-caps/defaults.ts
packages/core/src/domains/chrome-caps/index.ts
packages/core/src/domains/chrome-caps/resolve.ts
packages/core/src/domains/chrome-caps/types.ts
packages/core/src/domains/chrome-caps/useChromeCaps.ts
packages/core/src/domains/chrome-caps/useHoverTracking.ts
packages/core/src/domains/ingestion/contentHandlers.ts
packages/core/src/domains/ingestion/index.ts
packages/core/src/domains/ingestion/openFilePicker.ts
packages/core/src/domains/ingestion/placement.ts
packages/core/src/domains/ingestion/useCanvasIngestion.ts
packages/core/src/domains/longPress/longPressFeedback.ts
packages/core/src/domains/modes/modeLayers.ts
packages/core/src/domains/modes/modeTriggers.ts
packages/core/src/domains/pathEffects/effectSources.ts

<!-- done: 6 findings, files read: 16 -->
