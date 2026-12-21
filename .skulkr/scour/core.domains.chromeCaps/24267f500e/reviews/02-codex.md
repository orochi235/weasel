## Hover change notifications miss changes under a stationary pointer
- where: packages/core/src/domains/chrome-caps/useHoverTracking.ts:35 (useHoverTracking)
- scenario: Move onto a node, then pan the canvas with the wheel until empty space is under the stationary pointer. getHover repicks and returns null, but onChange still reports the old node until pointermove or pointerleave. A consumer using the documented change callback continues to show hover UI for that old node.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneChrome.ts
- size: design
- cause: live hover reads bypass change publication
- confidence: sure

## Replacing a global handler leaves the displaced handler's string flavors admitted
- where: packages/core/src/domains/ingestion/contentHandlers.ts:141 (registerContentHandler)
- scenario: Hot-replace a handler for an exact custom clipboard MIME with a handler of the same id for a different MIME. The old registration disappears from the registry, but its MIME admission and REGISTERED entry persist until its old disposer runs, even though replacement documents those displaced disposers as inert. Repeated replacements without retaining obsolete disposers accumulate obsolete admissions and registrations.
- evidence: read
- severity: medium
- size: function
- cause: replacement deletes registry entries without retiring their registrations
- confidence: sure

## File picker cancellation can leave its promise and input alive
- where: packages/core/src/domains/ingestion/openFilePicker.ts:35 (openFilePicker)
- scenario: Open the picker from a button and cancel in a browser or embedded webview without file-input cancel events. Neither listener fires, so the documented empty result never arrives and each cancellation leaves another hidden input attached to the document.
- evidence: read
- severity: low
- size: function
- cause: cleanup depends exclusively on change and cancel events
- confidence: sure

## Exact MIME matches with parameters fail after browser ingestion normalizes the item
- where: packages/core/src/domains/ingestion/contentHandlers.ts:197 (entryMatches)
- scenario: A consumer registers match: 'text/csv;charset=utf-8' and ingests a File with that MIME through CanvasExtensionApi.ingest. itemsFromFiles strips the parameters and sends text/csv, so the handler silently misses it. The same handler accepts the same file passed as a typed IngestItem with its original MIME. The registration can also admit a normalized string flavor that the handler then cannot claim.
- evidence: read
- severity: medium
- fix: packages/routing/src/ingestion/ingestItems.ts, packages/gestures/src/ui/ingestTypes.ts
- size: design
- cause: offer normalization discards information the handler pattern can require
- confidence: sure

## Path effects report item editing for sources they render as whole outlines
- where: packages/core/src/domains/pathEffects/effectSources.ts:29 (effectSourceFor)
- scenario: Apply a hidden-source roughen effect to text. The effect derives its visible geometry from the source's whole world path, but effectSourceFor(effectId, 'items') returns the hidden text node because the text shape has effectItems. textHitAt treats hits on the roughened outline as laid-out glyphs and routes them to the hidden text's end caret. The items role should only identify a source for an effect that actually consumes its items, as textAlong does.
- evidence: read
- severity: medium
- size: line
- cause: item role checks source painter capability without checking effect behavior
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
<!-- done: 5 findings, files read: 16 -->
