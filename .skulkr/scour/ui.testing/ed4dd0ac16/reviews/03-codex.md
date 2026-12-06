## Composed CSF stories erase inherited parameters with undefined overrides
- where: packages/ui/src/testing/composeStory.tsx:43 (combine)
- scenario: Meta sets parameters.controls.disable to true and a story sets that same field to undefined via an optional override → the composed decorator sees undefined, while Forge's combineParameters skips the override and preserves true.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing undefined guard
- confidence: sure

## Composed CSF stories pass the export name as the context ID
- where: packages/ui/src/testing/composeStory.tsx:69 (csf)
- scenario: A CSF decorator indexes its fixtures by context.id for Example/Button's Primary story → Forge supplies example-button--primary, while the test helper supplies Primary and the decorator misses its fixture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bypassed story ID normalization
- confidence: sure

## The font cascade check treats any inline font-family as a consumer override
- where: packages/ui/src/testing/fontCascade.tsx:112 (strays)
- scenario: A kit component itself hardcodes an inline fontFamily on its label or wrapper → the label matches its own computed font or inherits the wrapper's, and the harness accepts the regression as though the story had passed in that face.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: inline declaration used as a proxy for consumer ownership
- confidence: sure

## A font coverage case credits components whose names are unknown
- where: packages/ui/src/testing/fontCascade.tsx:200 (describeFontCascade)
- scenario: An anonymous forwardRef component is exported as CustomField and no case renders it → mountedTypes records undefined from unnamed React fibers, so seen finds that undefined and counts CustomField as mounted. An unmounted exclusion for it can also be wrongly reported stale.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: undefined inserted and queried as a component name
- confidence: sure

## The font cascade check can miss text inside an existing portal host
- where: packages/ui/src/testing/fontCascade.tsx:191 (describeFontCascade)
- scenario: A story portals a kit dialog into a pre-existing overlay root under body → the new dialog is outside the render host and the overlay root is filtered out as pre-existing, so the dialog can get mounting credit without its text ever being checked.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: body-child creation used to discover portal content
- confidence: sure

## Composed CSF stories drop decorators when no render is declared
- where: packages/ui/src/testing/composeStory.tsx:72 (csf)
- scenario: A CSF story has a decorator that renders the entire fixture and no render or meta component → Forge keeps the story and draws the decorator around an empty inner story, while storiesOf silently omits the fixture from both audits.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing render treated as an invalid story
- confidence: sure

## Empty text controls are counted as visible row text
- where: packages/ui/src/testing/paramsText.ts:50 (rowTexts)
- scenario: A params row has an empty input with an accessible name and no placeholder → the helper creates a visible text run from the accessible name and reports a mismatch if the empty control has a different font size. For an empty input with a placeholder, it reads the input font size instead of the placeholder's computed size.
- evidence: read
- severity: low
- fix:
- size: function
- cause: control metadata substituted for painted text
- confidence: sure

## The params text fixtures omit the token list control
- where: packages/ui/src/testing/paramsText.ts:123 (LEAVES_BY_KIND)
- scenario: A regression changes the font size of text in a tokens list → the advertised per-control fixture exercises only the ordinary list and never draws the tokens control.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixture covers the list kind but omits its alternate control
- confidence: sure

## CSS imports with ordinary whitespace before a URL's closing parenthesis fail to resolve
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: A sheet uses @import url(./base.css ); → the greedy unquoted URL capture includes the trailing space, so assemble reads a path ending in a space and throws ENOENT instead of inlining base.css.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: trailing URL whitespace captured as part of the filename
- confidence: sure

## CSS text that contains an import example is executed as an import
- where: packages/ui/src/testing/readModuleCss.ts:52 (assemble)
- scenario: A generated-content rule contains content: "@import './example.css';" → readModuleCss attempts to read example.css from disk, throwing if absent or corrupting the declaration if present. The quoted example should be preserved.
- evidence: read
- severity: low
- fix:
- size: function
- cause: import matching scans inside quoted CSS strings
- confidence: sure

## CSS import deduplication treats unconditioned nesting as a condition
- where: packages/ui/src/testing/readModuleCss.ts:58 (assemble)
- scenario: main.css imports shared.css directly and then imports branch.css, which also imports shared.css, all without conditions → the keys are the empty string and a colon, so the shared rules are emitted twice even though both paths have the same conditions.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty import conditions retained in the deduplication key
- confidence: sure

## A select row is hidden from the query when its chosen value starts with About
- where: packages/ui/src/testing/selectRow.ts:16 (trigger)
- scenario: The Topic row is set to About us and has accessible name "About us Topic" → trigger("Topic") rejects it before inspecting its label, so pick throws despite the row being present.
- evidence: read
- severity: low
- fix:
- size: function
- cause: help buttons identified by name prefix alone
- confidence: sure

## Fully transparent content is treated as visible by the text audits
- where: packages/ui/src/testing/shown.ts:8 (shown)
- scenario: A control with ordinary dimensions is inside a wrapper faded to opacity: 0 → shown returns true, and rowTexts or the font cascade can report a mismatch for text that contributes no visible pixels.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ancestor opacity omitted from visibility check
- confidence: sure

## Sweeps keep using stale hit points when a press moves the controls
- where: packages/ui/src/testing/sweep.ts:23 (sweepAcross)
- scenario: The first press updates a switch row and increases a label's width, moving the second switch → the subsequent move and release use its pre-press rectangle and hit a different element or throw, instead of sweeping the supplied controls.
- evidence: read
- severity: low
- fix:
- size: function
- cause: all coordinates measured before dispatching any events
- confidence: sure

## The teardown check drains leaked timeouts before looking for them
- where: packages/ui/src/testing/teardown.tsx:79 (cycle)
- scenario: A story schedules a long timeout on mount and neglects to clear it on unmount → probe.flush runs the callback and removes its live record on both passes, so the audit passes even though the timeout survived teardown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: callbacks consumed before the leak snapshot
- confidence: sure

## The teardown interaction can act twice on the same root control
- where: packages/ui/src/testing/teardown.tsx:33 (poke)
- scenario: A story's root is a button that toggles a popover on click → the first child and the query result are the same button, so the helper opens and closes the popover before unmount and misses cleanup failures that occur when it unmounts open.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: duplicate targets in the interaction list
- confidence: sure

## Teardown can leave its render host behind after a failed interaction
- where: packages/ui/src/testing/teardown.tsx:73 (cycle)
- scenario: A story throws during render or an update flushed by act after poke → cycle exits before host.remove, leaving an appended host in the document. Even Testing Library cleanup may remove a body container only if its render was registered, so the helper needs to own cleanup when rendering fails.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup outside an exception-safe block
- confidence: sure

## A continuously rendering story can stall the font cascade's settling loop
- where: packages/ui/src/testing/fontCascade.tsx:162 (settle)
- scenario: A story starts an animation that queues a React update every frame, and rendering under load takes longer than a frame → async act can keep flushing beyond the 50 ms timer, so the loop never advances to its half-second limit or reaches the case's cleanup. The repository testing guide documents this failure mode and the frame-holding act helper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded async act while animation frames remain active
- confidence: likely

## Parentheses inside CSS strings break supports import wrapping
- where: packages/ui/src/testing/readModuleCss.ts:15 (group)
- scenario: An import uses supports(selector([data-marker=")"])) → group treats the quoted closing parenthesis as syntax, cuts the supports expression short, and emits its remainder as a media condition. The imported sheet should remain under the full selector support test.
- evidence: read
- severity: low
- fix:
- size: function
- cause: condition scanner ignores string boundaries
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

<!-- done: 19 findings, files read: 16 -->
