## An undefined story parameter erases the inherited parameter in test composition
- where: packages/ui/src/testing/composeStory.tsx:43 (combine)
- scenario: Meta sets `options: { dense: true }` and a story sets `options: undefined` while assembling optional overrides → the composed decorator receives undefined, whereas Forge preserves the inherited options.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: undefined overrides are assigned
- confidence: sure

## Composed CSF stories expose the export name as the story ID
- where: packages/ui/src/testing/composeStory.tsx:69 (csf)
- scenario: A decorator reads `ctx.id` for story `Primary` under title `UI/Button` → the test gets `Primary`, whereas Forge generates `ui-button--primary`. ID-dependent decoration can take a different branch in the test.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: story ID generation is bypassed
- confidence: sure

## Font checks skip portals into an existing host
- where: packages/ui/src/testing/fontCascade.tsx:191 (describeFontCascade)
- scenario: A kit component portals text into an overlay host already present when the story mounts → the body-child diff excludes the host, so a wrong font on the portaled text passes. The same text is checked if the story creates a fresh top-level host.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: portal discovery compares only top-level body elements
- confidence: sure

## Unconditional CSS imports are duplicated when reached at different depths
- where: packages/ui/src/testing/readModuleCss.ts:59 (assemble)
- scenario: A module imports `base.css` directly and also imports `feature.css`, which unconditionally imports `base.css` → the two paths use different deduplication keys (empty string and a colon). The base rules appear twice under identical conditions and can override rules emitted between the copies.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional edges are included in the condition key
- confidence: sure

## Trailing whitespace inside an unquoted CSS import URL becomes part of the filename
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: Reading a sheet containing `@import url( ./base.css );` → the greedy URL capture includes the space after `base.css`, so readFileSync throws even though the browser resolves the existing stylesheet.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unquoted URL capture includes trailing CSS whitespace
- confidence: sure

## An import-shaped string in a CSS rule is treated as an actual import
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: A rule sets `content: "@import './example.css';";` to display a code example → the reader attempts to open example.css and either throws or replaces the text inside the declaration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the import scanner skips comments but consumes directives inside strings
- confidence: sure

## Select trigger lookup rejects real selections whose names start with “About”
- where: packages/ui/src/testing/selectRow.ts:16 (trigger)
- scenario: A Page select currently shows the option About Us, giving its trigger the name About Us Page → trigger('Page') rejects it before checking the associated row label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: help-button exclusion also matches selected option text
- confidence: sure

## An ordinary button can make select row lookup ambiguous
- where: packages/ui/src/testing/selectRow.ts:17 (trigger)
- scenario: A panel has a Mode select and an ordinary button named Edit Mode with no aria-labelledby → both match the suffix expression and the ordinary button passes the fallback label check, so trigger('Mode') throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback candidates are accepted without identifying select triggers
- confidence: sure

## Invisible text in a fully transparent subtree passes the visibility filter
- where: packages/ui/src/testing/shown.ts:10 (shown)
- scenario: A mounted panel fades out with opacity set to zero while retaining its dimensions → shown returns true for its children, and font tests can flag text that readers cannot see.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ancestor opacity is ignored
- confidence: sure

## Synthetic sweep moves report a button transition on every move
- where: packages/ui/src/testing/sweep.ts:15 (fireAt)
- scenario: A pointer handler checks button to distinguish transitions from movement → the scripted moves report button 0, whereas real primary-button drags report button -1 on pointermove and retain buttons 1.
- evidence: read
- severity: low
- fix:
- size: line
- cause: button defaults are shared across event types
- confidence: sure

## Teardown probes can leave a mounted story behind when a cycle rejects
- where: packages/ui/src/testing/teardown.tsx:73 (cycle)
- scenario: A story mounts and then rejects while React flushes its effects during one of the awaited act calls → the cycle skips its explicit unmount and host removal, leaving cleanup to external hooks. A render failure likewise bypasses the host removal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM and mount cleanup is outside a finally block
- confidence: sure

## Params text checks measure the wrapper instead of the text inside a rich label
- where: packages/ui/src/testing/paramsText.ts:53 (rowTexts)
- scenario: A row label wraps its text in a span at 12px while the label wrapper and value are both 14px → rowTexts reports the label at 14px, so the mismatch passes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label size is read from the wrapper rather than the text run
- confidence: sure

## Native story interactions cannot update config in the composed test component
- where: packages/ui/src/testing/composeStory.tsx:88 (native)
- scenario: A test interacts with Along's TrackGeometry story and its onConfig handler calls setConfig for the changed field → the composed story discards the update and continues rendering the default config. Forge's standalone index story applies the update.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: setConfig is a no-op and config has no per-mount state
- confidence: sure

## Composed CSF args preserve keys that Forge removes
- where: packages/ui/src/testing/composeStory.tsx:65 (csf)
- scenario: A story overrides an inherited arg with undefined and its render or decorator checks whether the key is present → the test receives an own key with value undefined, whereas Forge removes the key from the render context.
- evidence: read
- severity: low
- fix:
- size: line
- cause: merged args bypass undefined-key normalization
- confidence: sure

## Nested parameter dictionaries replace inherited settings when built with a null prototype
- where: packages/ui/src/testing/composeStory.tsx:36 (isPlain)
- scenario: A story adds an option through an Object.create(null) parameter dictionary over a regular meta dictionary → the composed story loses the inherited options, whereas Forge classifies both dictionaries as plain objects and merges them. Parameter objects from another realm can hit the same mismatch.
- evidence: read
- severity: low
- fix:
- size: line
- cause: plain-object check requires the local Object.prototype
- confidence: sure

## An own parameter named __proto__ disappears during composition
- where: packages/ui/src/testing/composeStory.tsx:43 (combine)
- scenario: A story obtains a parameter map from JSON containing an own object-valued __proto__ key → assignment changes the result's prototype and the key disappears from Object.keys, whereas Forge keeps it as an own parameter.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ordinary assignment invokes the inherited prototype setter
- confidence: sure

## A valid CSS import with a comment after the keyword is left unexpanded
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: A stylesheet uses `@import /* shared rules */ './shared.css';` → the reader leaves the import in place and reports none of the imported rules.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the import matcher requires a URL or string immediately after whitespace
- confidence: sure

## Font cascade cases skip explicit cleanup when rendering or settling fails
- where: packages/ui/src/testing/fontCascade.tsx:187 (describeFontCascade)
- scenario: A story throws while mounting or while an async effect is flushing → the exception occurs before the try block, so the case skips explicit host removal and, after a settling failure, unmount. The explicit cleanup runs when an assertion fails later in the case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the cleanup guard starts after fallible setup
- confidence: sure

## Frame-driven stories can keep test settling in React act until the test times out
- where: packages/ui/src/testing/fontCascade.tsx:162 (wait)
- scenario: A story continuously queues frame updates and a loaded runner takes at least a frame to render → the async act keeps finding pending updates to flush. The ten-iteration cap cannot end a wait that never returns. Teardown's async act calls before unmount have the same issue because its probe tracks frames without preventing them from running.
- evidence: read
- severity: medium
- fix: packages/ui/src/testing/teardown.tsx
- size: function
- cause: asynchronous act leaves animation frames running during its drain
- confidence: sure

## Font checks stop before a temporarily quiet lazy story appears
- where: packages/ui/src/testing/fontCascade.tsx:171 (settle)
- scenario: A story shows a stable suspense fallback while a lazy import takes 150 ms → the first two waits see identical HTML and settling exits around 100 ms. By the time the lazy component mounts, the case can already have measured and unmounted the fallback, missing its text and mounted type.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: two equal markup snapshots imply readiness
- confidence: sure

## Files read

packages/ui/src/testing/badge.ts
packages/ui/src/testing/composeStory.tsx
packages/ui/src/testing/contextMenu.ts
packages/ui/src/testing/fontCascade.tsx
packages/ui/src/testing/geometry.ts
packages/ui/src/testing/icon.ts
packages/ui/src/testing/labViews.ts
packages/ui/src/testing/paintedContrast.ts
packages/ui/src/testing/paramsText.ts
packages/ui/src/testing/prefs.ts
packages/ui/src/testing/readModuleCss.ts
packages/ui/src/testing/selectRow.ts
packages/ui/src/testing/shown.ts
packages/ui/src/testing/sweep.ts
packages/ui/src/testing/teardown.tsx
packages/ui/src/testing/withIcons.tsx

<!-- done: 20 findings, files read: 16 -->
