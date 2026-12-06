## Story parameters set to undefined erase inherited values in the harness
- where: packages/ui/src/testing/composeStory.tsx:43 (combine)
- scenario: Meta defines `parameters: { panel: { label: 'Preview' } }` and a story supplies `{ panel: { label: undefined } }` → a decorator sees undefined in the harness, while Forge's combineParameters skips undefined and supplies 'Preview'.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing undefined filter
- confidence: sure

## CSF story context carries the export name in place of the story ID
- where: packages/ui/src/testing/composeStory.tsx:69 (csf)
- scenario: A decorator for `Primary` under title `UI/Button` keys its fixture by context ID → the harness supplies `Primary` while Forge supplies `ui-button--primary`, so the same decorator selects a different fixture.
- evidence: read
- severity: low
- fix:
- size: line
- cause: export name substituted for normalized ID
- confidence: sure

## Font cascade coverage skips portals mounted into existing containers
- where: packages/ui/src/testing/fontCascade.tsx:191 (describeFontCascade)
- scenario: A story portals kit text into an overlay container already under body → the container is in the initial children set, and the text is outside host, so a wrong font there goes unchecked.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: new body children used as a proxy for portal ownership
- confidence: sure

## Font cascade coverage accepts hardcoded inline families on kit elements
- where: packages/ui/src/testing/fontCascade.tsx:112 (strays)
- scenario: A kit component renders its label with a hardcoded inline `fontFamily: 'Arial'` → closest(ROOTS) returns the label itself, so the comparison accepts Arial even when the caller never chose it and the probe uses a different face.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inline family assumed to come from a consumer prop
- confidence: sure

## Font cascade settling can finish before the first delayed update
- where: packages/ui/src/testing/fontCascade.tsx:171 (settle)
- scenario: A lazy story or persisted read first changes the DOM at 150 ms → on an idle page the 50 and 100 ms samples match, so the harness checks the placeholder and unmounts before checking the loaded content.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first unchanged interval treated as readiness
- confidence: sure

## A failed font cascade render or settle can leave its host in the document
- where: packages/ui/src/testing/fontCascade.tsx:187 (describeFontCascade)
- scenario: A story throws during render or a delayed effect makes settle reject → the finally block is never entered, and Testing Library cleanup leaves a caller-supplied container attached. Later cases inherit an extra probe element.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup guard begins after fallible work
- confidence: sure

## Params text checks miss font-size overrides on the text inside a label
- where: packages/ui/src/testing/paramsText.ts:53 (rowTexts)
- scenario: A row label wrapper computes to 13px and contains a span drawing its entire caption at 11px, while the value is 13px → mismatches passes even though the reader sees different sizes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper style substituted for label text style
- confidence: sure

## The CSS reader tries to inline imports written inside string values
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: A fixture stylesheet contains `.example::before { content: "@import './example.css';"; }` → the reader tries to open example.css, throwing if it is absent or changing the content value if it exists.
- evidence: read
- severity: low
- fix:
- size: function
- cause: import matching ignores CSS string boundaries
- confidence: sure

## Unquoted CSS import URLs with trailing whitespace resolve to the wrong path
- where: packages/ui/src/testing/readModuleCss.ts:55 (assemble)
- scenario: A stylesheet uses `@import url( ./base.css );` and base.css exists → the unquoted capture includes the space before the closing parenthesis, so the reader attempts to open a filename ending in a space.
- evidence: read
- severity: low
- fix:
- size: line
- cause: greedy URL capture retains trailing whitespace
- confidence: sure

## Quoted parentheses inside an import condition break its generated supports block
- where: packages/ui/src/testing/readModuleCss.ts:13 (group)
- scenario: A stylesheet imports under `supports(selector([data-state=")"]))` → the quoted closing parenthesis closes the helper's group early, and the rest is emitted as a bogus media condition.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parentheses counted inside CSS strings
- confidence: sure

## Relative stylesheet entry paths can hide an import cycle
- where: packages/ui/src/testing/readModuleCss.ts:46 (readModuleCss)
- scenario: Call readModuleCss with `path/a.css`, where A imports B and B imports A → the initial A is tracked by its relative path and the recursive A by its absolute path. When A next imports B, deduplication skips B before cycle detection and returns CSS with A inlined twice instead of throwing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: entry path is not normalized with imported paths
- confidence: sure

## Select-row lookup mistakes ordinary buttons for select triggers
- where: packages/ui/src/testing/selectRow.ts:17 (trigger)
- scenario: A view has a select row labeled Mode and an ordinary button labeled Edit Mode with no aria-labelledby → both match the suffix and pass the filter, so trigger('Mode') throws despite there being exactly one Mode select row.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: matches accessible names without checking listbox trigger semantics
- confidence: sure

## The visibility helper accepts completely transparent text
- where: packages/ui/src/testing/shown.ts:9 (shown)
- scenario: An exiting row or one of its ancestors has opacity zero while its normal layout is still present → shown returns true and the font or params harness can report a mismatch in text the reader cannot see.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ancestor opacity is ignored
- confidence: sure

## Sweep move events report a fresh primary button change
- where: packages/ui/src/testing/sweep.ts:15 (fireAt)
- scenario: A consumer handles moves only when no button changed during the move (`button === -1` while `buttons === 1`) → a real held-button pointermove takes that branch, but the synthetic sweep sets button to zero and the drag test exercises a different path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared button field for press, move, and release
- confidence: sure

## A failed teardown cycle skips removal of the test host
- where: packages/ui/src/testing/teardown.tsx:73 (cycle)
- scenario: Rendering the story or flushing an effect throws → control skips host.remove(), and Testing Library's cleanup unmounts without removing the supplied container. Later cases run with extra DOM from the failed fixture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: host cleanup has no finally guard
- confidence: sure

## A direct interactive story root consumes two poke slots
- where: packages/ui/src/testing/teardown.tsx:33 (poke)
- scenario: A story's root is a focusable composite with three interactive descendants → it is both firstElementChild and the first selector match. The root is poked twice and the fourth distinct target never gets exercised, so a leak requiring interaction with that target goes unchecked.
- evidence: read
- severity: low
- fix:
- size: line
- cause: duplicate targets counted against interaction cap
- confidence: sure

## Native story controls cannot update config in a composed story
- where: packages/ui/src/testing/composeStory.tsx:88 (native)
- scenario: A test renders the TrackGeometry story and uses a control whose onConfig calls setConfig → the callback is discarded and the view stays on its initial direction and station count. In Forge the same control updates the trial and redraws the view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: config setter is a no-op
- confidence: sure

## Cross-realm story parameters replace inherited nested options instead of merging them
- where: packages/ui/src/testing/composeStory.tsx:36 (isPlain)
- scenario: A test builds a story's nested parameters using structuredClone in the repository's vmThreads jsdom project → the resulting plain object has Node's prototype, fails the local prototype comparison, and replaces unrelated nested meta options instead of preserving them.
- evidence: read
- severity: low
- fix:
- size: line
- cause: realm-dependent plain-object check
- confidence: sure

## A continuously updating story can hang the font cascade settle loop
- where: packages/ui/src/testing/fontCascade.tsx:162 (wait)
- scenario: A story starts a frame-driven transport and, on a loaded worker, each resulting render takes at least one frame → React's async act keeps finding another update and the first wait may never resolve. The ten-iteration bound does not apply until act returns, so the test times out instead of checking the story.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: async act leaves animation frames running while draining updates
- confidence: likely

## CSF story parameters named __proto__ are lost during composition
- where: packages/ui/src/testing/composeStory.tsx:43 (combine)
- scenario: A story gets parameters from JSON with an own `__proto__` property → assignment changes the merged object's prototype, leaving the parameter absent from its own keys and exposing its contents through inheritance. Forge keeps that key as an ordinary own property.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ordinary property assignment invokes the inherited prototype setter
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
