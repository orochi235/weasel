## Capturing a data-URL density candidate changes its intrinsic size
- where: packages/forge/src/shell/captureEmbed.ts:109 (settleChoices)
- scenario: Capture a decoded image whose only candidate is a 200px-wide data URL declared as 2x, with object-fit:none in a wider box. shownSource preserves the 2x descriptor deliberately, but settleChoices processes that srcset again and writes the URL as src. The picture paints the object at 200 CSS pixels instead of 100.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureReplaced.ts
- size: function
- cause: resolved density candidate is treated as an unresolved choice
- confidence: sure

## A decoded video loses its native controls in the picture
- where: packages/forge/src/shell/captureReplaced.ts:42 (copyMedia)
- scenario: Capture a paused video with controls enabled and a readable current frame. The export replaces the video with an img and removes controls, so the visible play button and timeline disappear.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: frame bitmap excludes the video control chrome
- confidence: sure

## A responsive image decode leaves its fallback timer running
- where: packages/forge/src/shell/captureEmbed.ts:117 (settleChoices)
- scenario: Capture a story with an unresolved picture candidate whose imported probe decodes immediately from cache. Each probe leaves a 15-second timeout outstanding after its race is settled. Repeated captures accumulate timers until their original deadlines.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the losing timeout is never cleared
- confidence: sure

## Inlined SVG sprites lose style rules addressed to their IDs
- where: packages/forge/src/shell/captureEmbed.ts:89 (embedUses)
- scenario: A story uses icons.svg#check, where the symbol contains a path with id="tick" and the sprite defines its fill with a style rule #tick { fill: green }. The capture renames the path ID and preserves the original style rule. The referenced icon loses its green fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ID rewrites skip stylesheet selectors and declarations
- confidence: sure

## A scrolled textarea loses its authored scrollbar thumb and track
- where: packages/forge/src/shell/captureShadow.ts:82 (copyElement)
- scenario: Capture an overflow:scroll textarea with visible classic scrollbars after scrolling, such as the textarea with 18px custom scrollbars in captureLive.browser.test.ts. The shortcut creates a clipped stand-in with the original client dimensions, so the scrollbar gutters remain, but it never draws bars there. The visible live thumb and track are gone.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureControls.ts, packages/forge/src/shell/captureScrollbars.ts
- size: function
- cause: scrolled text-control path bypasses scrollbar painting
- confidence: sure

## A scroller's generated absolute overlay scrolls differently from its DOM equivalent
- where: packages/forge/src/shell/captureShadow.ts:107 (copyElement)
- scenario: Put a position:absolute;top:80px ::before badge on a position:relative overflow:auto box, then scroll down 40px. The live badge moves up with the scrolled content. The copy places its pseudo on an unpositioned inner wrapper, so it still anchors to the outer box. Explicit top stays at 80px, while the equivalent DOM child is shifted by keepPositions.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureScroll.ts
- size: function
- cause: inset correction visits DOM children only
- confidence: sure

## A shadow video capture redraws a poster that seeking dismissed
- where: packages/forge/src/shell/captureReplaced.ts:115 (videoPixels)
- scenario: Seek a paused video inside an open shadow root away from zero and then back to zero before capturing. The media events never reach trackVideoPosters, currentTime is zero and played is empty. The capture redraws the poster even though the live video has switched to its decoded frame.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: window-only tracker misses non-composed media events
- confidence: sure

## A declaration-form import condition discards a supported stylesheet
- where: packages/forge/src/shell/captureSheets.ts:99 (importedCss)
- scenario: A story imports its slider styling with @import url("range.css") supports(display: grid). The browser accepts the declaration form inside supports(), but passing the bare "display: grid" to one-argument CSS.supports evaluates it as a condition and fails. The capture drops the import's slider-thumb rules and any named resources it defines.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: import declaration syntax is passed as a full supports condition
- confidence: sure

## Scoped slider styles are evaluated against a missing ancestor
- where: packages/forge/src/shell/captureSheets.ts:112 (groupCss)
- scenario: Wrap a story in a workshop ancestor with class theme and apply @scope (.theme) { input::-webkit-slider-thumb { background: lime } }. The slider matches live. The capture keeps the scope selector instead of marking a live match. The picture omits the ancestor, so the thumb rule never applies.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scope context is reevaluated against the flattened capture tree
- confidence: sure

## A shadow slider rule loses a sibling selector after a host child combinator
- where: packages/forge/src/shell/captureSheets.ts:204 (shadowMatches)
- scenario: An open shadow root uses :host > label + input::-webkit-slider-thumb to style a range input next to its label. The capture matches the label, then queries the label's descendants with :scope + input. The input is its sibling, so no copy is marked and the live thumb styling disappears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: descendant query is used for a sibling combinator
- confidence: sure

## Noninteractive shadow popovers paint in tree order instead of opening order
- where: packages/forge/src/shell/captureTopLayer.ts:49 (overlapOrder)
- scenario: An open shadow root contains two overlapping manual popovers with pointer-events:none, such as two visual overlays. Open the second DOM child first and the first child last. The live first child paints on top. The window listener does not hear either opening, and the hit-test stack omits both overlays, so the capture paints the second DOM child on top.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: top-layer fallback uses pointer hit order as paint order
- confidence: sure

## Files read

packages/forge/src/shell/breadcrumb.ts
packages/forge/src/shell/captureBaseline.ts
packages/forge/src/shell/captureControls.ts
packages/forge/src/shell/captureEmbed.ts
packages/forge/src/shell/captureFile.ts
packages/forge/src/shell/captureFlat.ts
packages/forge/src/shell/captureLive.ts
packages/forge/src/shell/captureMeasure.ts
packages/forge/src/shell/capturePicture.fixture.ts
packages/forge/src/shell/capturePseudos.ts
packages/forge/src/shell/captureReplaced.ts
packages/forge/src/shell/captureScroll.ts
packages/forge/src/shell/captureScrollbars.ts
packages/forge/src/shell/captureShadow.ts
packages/forge/src/shell/captureSheets.ts
packages/forge/src/shell/captureStickyPseudo.ts
packages/forge/src/shell/captureTopLayer.ts
packages/forge/src/shell/checkShellConfig.ts
packages/forge/src/shell/dependencies.ts
packages/forge/src/shell/documentInstrument.tsx
packages/forge/src/shell/followEdits.ts
packages/forge/src/shell/frameActions.ts
packages/forge/src/shell/frameInputs.ts
packages/forge/src/shell/frameLink.ts
packages/forge/src/shell/framePool.ts
<!-- done: 11 findings, files read: 25 -->
