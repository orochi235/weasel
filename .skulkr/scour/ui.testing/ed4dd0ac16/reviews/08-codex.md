## Calling a CSF story from a decorator runs its hooks on the decorator's fiber
- where: packages/ui/src/testing/composeStory.tsx:70 (csf)
- scenario: A decorator has a toggle that conditionally calls Story(), and the story render uses useState. Toggling the story visible adds the story's hooks to the decorator's existing hook list and React throws. Forge's Story() returns a separate scoped element that owns the render hooks, so the same decorator can toggle it safely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw render wrapper exposed as callable Story
- confidence: sure

## The font audit accepts fallback stacks that replace the consumer's fallbacks
- where: packages/ui/src/testing/fontCascade.tsx:124 (strays)
- scenario: A kit descendant sets font-family to 'Cascade Probe', monospace. The harness accepts it by first-family equality, even though the probe font is deliberately unavailable and the new fallback changes the rendered face.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparison ignores the fallback stack
- confidence: sure

## The font audit skips text drawn by inputs with button values
- where: packages/ui/src/testing/fontCascade.tsx:36 (TEXT_CONTROLS)
- scenario: A kit component draws an input type=submit with value=Save and leaves the browser's default control font in place. Save has no text node and the input does not match the control selector, so the audit reports success.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete selector for native text controls
- confidence: sure

## Duplicate export names silently drop components from font coverage
- where: packages/ui/src/testing/fontCascade.tsx:74 (exportedComponents)
- scenario: Two component modules export different components as Header. The later export overwrites the first, which disappears from the required coverage list and can go completely unrendered with a passing suite.
- evidence: read
- severity: medium
- fix: packages/ui/src/fontCascade.browser.test.tsx
- size: design
- cause: unqualified export name used as unique identity
- confidence: sure

## Portal text without an element bypasses font ownership checks
- where: packages/ui/src/testing/fontCascade.tsx:130 (strays)
- scenario: A kit component portals a string into a preexisting story-owned element with a font reset. The harness locates the portal's text node but tests the owner of its parent element. That element belongs to the story, so visible text inserted by the kit escapes the audit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: text ownership inferred from its DOM parent
- confidence: sure

## A slow Suspense story can pass the font audit while still showing its fallback
- where: packages/ui/src/testing/fontCascade.tsx:223 (settle)
- scenario: A lazy story takes 700 ms to resolve on a busy runner. After ten waits the harness proceeds with the fallback, which can have no stray text. The case passes even if the loaded story resets its font, and the suite's separate coverage can already be satisfied by another story.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unresolved Suspense at the deadline is treated as settled
- confidence: sure

## An unmount error leaves the audit containers attached
- where: packages/ui/src/testing/teardown.tsx:81 (cycle)
- scenario: A story effect throws during cleanup. Its unmount propagates the error before host.remove runs. Both audit helpers promise to remove the container on failure, but a failed case leaves a DOM node for subsequent tests.
- evidence: read
- severity: medium
- fix: packages/ui/src/testing/fontCascade.tsx
- size: line
- cause: container removal depends on successful unmount
- confidence: sure

## Teardown can pass while each mount replaces one leaked listener with another
- where: packages/ui/src/testing/teardown.tsx:102 (describeTeardown)
- scenario: A component detaches a listener retained from the prior mount before adding a new listener, then forgets to detach the new listener on unmount. There is a fresh live listener after the measured cycle, but grownSince sees one listener in both snapshots and returns no finding.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/leakProbe.ts
- size: function
- cause: comparison checks counts per kind before checking registration identity
- confidence: sure

## The teardown poke clicks an interactive root twice
- where: packages/ui/src/testing/teardown.tsx:33 (poke)
- scenario: A story's root is an expandable button. It is included both as firstElementChild and in the interactive query. The first click opens it and the second closes it, so the audit misses cleanup needed when that button unmounts while open. A duplicate can also displace a different control from the four targets.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overlapping target lists are sliced before deduplication
- confidence: sure

## Row text checks skip visible readouts placed beside the label
- where: packages/ui/src/testing/paramsText.ts:45 (rowTexts)
- scenario: A PropertyRow draws its readout in the rowLabel span, as it does for a non-trailing readout. If the readout's font size differs from the label's, mismatches still passes because rowTexts excludes everything under the label wrapper. Its label text also incorrectly includes the readout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label wrapper mistaken for the label text subtree
- confidence: sure

## Row text checks include a textarea's stale default value
- where: packages/ui/src/testing/paramsText.ts:45 (rowTexts)
- scenario: A textarea starts with defaultValue Old and a browser test edits it to New. The text walker records Old from the textarea's default text node, then the control scan adds New from value. Only New is displayed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: text nodes inside textarea are scanned as rendered value text
- confidence: sure

## The CSS reader expands import-looking text inside quoted values
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: A documentation example uses content: "@import './theme.css';" to show literal CSS. The helper attempts to load theme.css and throws if it does not exist. If it exists, it substitutes its stylesheet into the quoted content and corrupts the output.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: import scanner does not track CSS string tokens
- confidence: sure

## Whitespace before a relative URL's closing parenthesis becomes part of the filename
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: A stylesheet uses the valid @import url(./base.css ); form. The greedy unquoted capture keeps the trailing space, so the helper resolves base.css with a trailing space and throws on a missing file even though base.css exists.
- evidence: read
- severity: low
- fix:
- size: line
- cause: URL value capture includes CSS separator whitespace
- confidence: sure

## A quoted parenthesis breaks CSS import condition grouping
- where: packages/ui/src/testing/readModuleCss.ts:13 (group)
- scenario: An import uses supports(selector([data-label=")"])). The scanner counts the quoted parenthesis as closing syntax, ends the supports group early, and emits the final parenthesis as a spurious media condition.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parenthesis scanner ignores CSS quoting
- confidence: sure

## Select lookup rejects a genuine trigger whose selected value starts with About
- where: packages/ui/src/testing/selectRow.ts:16 (trigger)
- scenario: A Mode row has the selected option About right. Its accessible name is About right Mode and its label reference resolves to Mode, but the name regex excludes it before that label can be checked. The helper throws with zero rows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: help button exclusion applied to the whole accessible name
- confidence: sure

## Fully transparent elements are classified as visible
- where: packages/ui/src/testing/shown.ts:9 (shown)
- scenario: A story fades its inactive panel to opacity: 0 and leaves it mounted. The text in the panel has dimensions and visible visibility, so the font and text-size helpers can report failures on text a reader cannot see.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ancestor opacity is ignored
- confidence: sure

## A sweep keeps aiming at old positions after an earlier event moves the controls
- where: packages/ui/src/testing/sweep.ts:23 (sweepAcross)
- scenario: A controlled checkbox group changes the width or placement of its rows on the first selection, such as when an inline label appears. Subsequent events still hit-test the coordinates captured before pointerdown, so the intended next row can be skipped or a different row toggled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: path coordinates sampled before the gesture begins
- confidence: sure

## A failed sweep can leave its pointer press active
- where: packages/ui/src/testing/sweep.ts:27 (sweepAcross)
- scenario: A caller sweeps from a visible switch toward a later switch outside the viewport. Pointerdown is delivered, then elementFromPoint returns null on the later point and the helper throws before pointerup. The mounted gesture stays active after the caller catches the error.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no cancellation on failure after pointerdown
- confidence: sure

## A font-related custom property can exempt an element's actual font reset
- where: packages/ui/src/testing/fontCascade.tsx:123 (strays)
- scenario: A component sets an unrelated inline custom property named --preview-font-family and a class resets the component text to serif. The style substring match makes that element its own font root, so its serif text passes against itself even though no inline font-family declaration selected serif.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inline font root detected by attribute substring
- confidence: sure

## Teardown snapshots miss residual portal nodes under a persistent target
- where: packages/ui/src/testing/teardown.tsx:103 (describeTeardown)
- scenario: A story appends an overlay div to a preexisting portal host on each mount and forgets to remove it. The residue snapshot records direct body and head children and selected attributes. With neither aria-hidden nor inert on the overlay, the second leaked child leaves the snapshot unchanged, and the test passes.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/domResidue.ts
- size: function
- cause: DOM snapshot ignores ordinary descendants of persistent containers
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
