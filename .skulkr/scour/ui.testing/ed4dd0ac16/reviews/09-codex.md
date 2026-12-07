## Font cascade misses controls whose visible text is an input value
- where: packages/ui/src/testing/fontCascade.tsx:36 (strays)
- scenario: A kit component renders an input submit button with value "Save" and the browser's default control font. It has no text node and is absent from TEXT_CONTROLS, so the audit passes despite the visible label using the wrong face.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: incomplete text-control selector
- confidence: sure

## Font cascade exempts family resets written inline by the component itself
- where: packages/ui/src/testing/fontCascade.tsx:123 (strays)
- scenario: A kit component renders a span with inline fontFamily resolved from its own UI font token, discarding the consumer's inherited face. The span qualifies as its own root and passes by comparison with itself. The exemption should apply to consumer-provided faces.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inline declaration treated as proof of consumer ownership
- confidence: sure

## External portals that render bare text bypass the font check
- where: packages/ui/src/testing/fontCascade.tsx:129 (strays)
- scenario: A kit component appends a portal container beneath body and its stylesheet gives that container the UI face. It portals a string directly into the container. drawnRoots includes the text, but strays checks ownership on the imperatively created container, which has no React fiber. The visible text escapes the cascade check.
- evidence: read
- severity: low
- fix:
- size: function
- cause: text ownership inferred solely from its DOM parent
- confidence: sure

## A failed unmount leaves the harness container attached
- where: packages/ui/src/testing/teardown.tsx:81 (cycle), packages/ui/src/testing/fontCascade.tsx:246 (caseStrays)
- scenario: An effect cleanup throws during view.unmount(). Both helpers promise to remove their host even on failure, but host.remove() is the next statement and never runs. The failed case leaves a body child behind for subsequent cases.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: throwing cleanup precedes mandatory host removal
- confidence: sure

## The teardown check drains an uncancelled timeout before measuring leaks
- where: packages/ui/src/testing/teardown.tsx:84 (cycle)
- scenario: A story schedules a long one-shot timeout on every mount and forgets to cancel it in cleanup. cycle flushes pending callbacks immediately after unmount. The probe deletes the timeout's live record when it fires, so neither post-cycle snapshot sees the timeout even though production would retain it and run its callback after teardown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: forced timer execution before residue measurement
- confidence: sure

## A fault on the sweep path leaves the synthetic pointer pressed
- where: packages/ui/src/testing/sweep.ts:27 (sweepAcross)
- scenario: The first target is visible and pointerdown starts a drag, but the next target is outside the viewport or was removed by the press handler. fireAt throws if its hit test is empty, and no release or cancel is delivered, so drag state and document listeners can survive the failed sweep.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no release or cancel on partial failure
- confidence: sure

## Opacity-zero content is reported as visible
- where: packages/ui/src/testing/shown.ts:8 (shown)
- scenario: A control hides a measuring copy of its label using opacity: 0 on a wrapper. Its descendants have layout and visible visibility, so shown returns true and the text audits can fail on the invisible copy's font.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ancestor opacity ignored
- confidence: sure

## The CSS assembler follows import-looking text inside strings
- where: packages/ui/src/testing/readModuleCss.ts:6 (assemble)
- scenario: A stylesheet contains .example::before { content: "@import './snippet.css';"; } to show a CSS example. The regex recognizes the string contents as a real directive, and the helper tries to read snippet.css or corrupts the original declaration by inserting its content. The declaration should pass through unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: import scanner has no CSS string context
- confidence: sure

## The CSS assembler cannot parse a quoted closing parenthesis in supports
- where: packages/ui/src/testing/readModuleCss.ts:13 (group)
- scenario: An import uses supports(selector([data-label=")"])). group counts the quoted closing parenthesis as syntax and returns a truncated condition, leaving the extra closing parenthesis to be emitted as a media query. The selector test should remain intact.
- evidence: read
- severity: low
- fix:
- size: function
- cause: condition scanner counts parentheses in quoted strings
- confidence: sure

## Repeated imports into anonymous layers collapse into one layer
- where: packages/ui/src/testing/readModuleCss.ts:59 (assemble)
- scenario: Import shared.css into an anonymous layer, import override.css into a second anonymous layer, then import shared.css into another anonymous layer. CSS gives each anonymous layer its own cascade order, so shared.css can win in the third layer. The assembler deduplicates the first and third occurrences and reports override.css as the last layer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: anonymous layer occurrences share a deduplication key
- confidence: sure

## Native story renders run above the providers supplied by their decorators
- where: packages/ui/src/testing/composeStory.tsx:92 (native)
- scenario: A decorator returns <Provider value={configured}>{inner()}</Provider> and the story render calls useContext directly. The harness invokes spec.render while evaluating the decorator's children, before React enters Provider, so the render sees the default value or throws. Forge's StoryHost returns a RenderStory element from inner(), so React calls the render below Provider.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct invocation of the decorated story render
- confidence: sure

## Legitimate themed font roots are checked against the outer probe
- where: packages/ui/src/testing/fontCascade.tsx:34 (strays)
- scenario: A story mounts a subtree with data-wzl-theme and imports packages/theme/src/fonts.css, whose theme root deliberately sets the UI face. An inheriting kit label below that root appears in Probe UI and fails comparison against Cascade Probe because the helper does not recognize the theme root.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: valid themed subtree omitted from root detection
- confidence: sure

## Inline property readouts escape the row text-size audit
- where: packages/ui/src/testing/paramsText.ts:45 (rowTexts)
- scenario: A PropertyRow labeled "Opacity" puts its ordinary "0.65" readout under rowLabel. If the readout text changes font size, the walker discards it with all label descendants and only checks the wrapper's size. The readout should be compared as a value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label wrapper excluded wholesale despite containing values
- confidence: sure

## Select rows become unfindable when the selected value starts with About
- where: packages/ui/src/testing/selectRow.ts:16 (trigger)
- scenario: A Mode select currently shows "About right" and its accessible name is "About right Mode". The negative lookahead rejects it along with the help button before labelOf can verify its real label. The row should remain selectable regardless of its current option.
- evidence: read
- severity: low
- fix:
- size: function
- cause: help exclusion applied to the entire value-prefixed name
- confidence: sure

## Unquoted CSS import URLs retain padding in the filesystem path
- where: packages/ui/src/testing/readModuleCss.ts:54 (assemble)
- scenario: A stylesheet uses @import url( ./base.css );. The greedy unquoted URL capture keeps the space before the closing parenthesis, so resolve targets a file whose name ends in a space and readFileSync throws. CSS treats that space as padding.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unquoted URL token includes trailing padding
- confidence: sure

## The teardown interaction limit can count the same target twice
- where: packages/ui/src/testing/teardown.tsx:33 (poke)
- scenario: A story renders four sibling buttons directly under the host. The first child is also the first INTERACTIVE match, so it takes two slots and gets clicked twice while the fourth button is never exercised. This can miss a leak the fourth button starts and toggle the first button back out of its intended interaction state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: first-child fallback duplicates a matched target before truncation
- confidence: sure

## The teardown harness skips interactive content rendered through portals
- where: packages/ui/src/testing/teardown.tsx:33 (poke)
- scenario: A story mounts an already-open dialog into document.body and its portal contains the only buttons. The render host is empty, so poke performs no interactions. A listener leak that starts when a portal button is pressed goes undetected despite the dialog being visible and interactive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: interaction targets limited to DOM descendants of the render host
- confidence: sure

## Picking a select option fails when another listbox is visible
- where: packages/ui/src/testing/selectRow.ts:27 (pick)
- scenario: The page contains a standalone visible listbox alongside the Mode select. pick identifies and opens Mode, but the global getByRole('listbox') finds both listboxes and throws. The option lookup should use the listbox controlled by the selected trigger.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: listbox lookup detached from the trigger
- confidence: sure

## A lingering Suspense fallback can silently pass a font case
- where: packages/ui/src/testing/fontCascade.tsx:239 (caseStrays)
- scenario: A story's lazy content is still loading after the ten waits and its fallback has no kit text. settle returns and caseStrays sees no stray text, so the case passes without examining what the story draws once ready. The suite-wide mount check can also pass when another story mounts the same component.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: timeout treated the same as readiness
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
