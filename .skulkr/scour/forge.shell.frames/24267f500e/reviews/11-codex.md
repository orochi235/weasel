## Scrolling a container leaves preserved whitespace runs behind in its capture
- where: packages/forge/src/shell/captureScroll.ts:91 (movesIn)
- scenario: Horizontally scroll a preformatted code sample with underlined text and token spans separated by text nodes containing spaces. The capture shifts the spans but leaves the decorated spaces at their original coordinates because trim returns an empty string.
- evidence: read
- severity: low
- fix:
- size: line
- cause: whitespace-only nodes are assumed to paint nothing
- confidence: likely

## A nested rotated scroller applies its sticky offset along the wrong axis
- where: packages/forge/src/shell/captureMeasure.ts:49 (stuckOffset)
- scenario: Scroll a nested vertical scroller with `transform: rotate(90deg)` until its header sticks. The header's vertical sticking displacement appears on the horizontal viewport axis. The capture divides that horizontal displacement by a bounding-box scale and applies it as a horizontal local translation. It needs to convert the displacement into the scroller's own coordinate axes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport displacement converted using scale alone
- confidence: sure

## Moving raw text changes which sibling selectors match
- where: packages/forge/src/shell/captureScroll.ts:149 (applyMove)
- scenario: A scroll box starts with text followed by a button styled with `.scroller > button:first-child`. Text nodes do not count for first-child, so that rule matches live. Once the capture wraps the text in an element, the button stops matching and can change size or color.
- evidence: read
- severity: medium
- fix:
- size: function
 - cause: an inserted element changes structural selectors
 - confidence: sure

## Nested media rules can keep evaluating against the picture viewport
- where: packages/forge/src/shell/captureSheets.ts:74 (liveCss)
- scenario: A story has an `@media (min-width: 800px)` block inside `@supports (display: grid)`. The live viewport is 1200px wide and the exported picture is 400px wide. The enclosing rule's CSSOM serialization indents the nested rule's lines, so searching it for the child's standalone multiline cssText can fail. The unrewritten media query then evaluates against the picture and drops the live styling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested CSS rewritten by exact substring matching against formatted serialization
- confidence: likely

## Two manual popovers in a shadow tree can paint in reverse order
- where: packages/forge/src/shell/captureTopLayer.ts:38 (topLayerOrder)
- scenario: Put two overlapping manual popovers in one shadow root and open the second in DOM order first. The window listener cannot hear their shadow-local beforetoggle events. Both get order zero because the fallback only hit-tests modals, so the capture paints the DOM-later popover above the one the user opened last.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: missing open order for shadow-local popovers
- confidence: sure

## Story edit tracking grows for the lifetime of a dev workshop
- where: packages/forge/src/shell/followEdits.ts:40 (pendingEdits)
- scenario: Repeatedly edit a component that accepts its own update through React Fast Refresh. The Vite plugin names the stories that reach it, but no update names the importers at those revisions, so each file set stays in named indefinitely. Edits that do reach importers also leave every revision in announced after arrival.
- evidence: read
- severity: low
- fix:
- size: design
- cause: completed and self-accepted revisions have no retirement path
- confidence: sure

## A throwing frame action covers the working story
- where: packages/forge/src/shell/frameLink.ts:61 (setStatus)
- scenario: Press a config action that throws after the story renders. The link sets showing to true because the story is still usable, but sends the fault to the same full-stage overlay used for import and render failures. The opaque overlay covers the iframe and intercepts interaction. The action failure should be visible while the story remains available.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/FrameView.tsx, packages/forge/src/shell/shell.css
- size: design
- cause: recoverable action faults and blocking story faults share one presentation
- confidence: sure

## A data-URL animated image is copied without freezing its pixels
- where: packages/forge/src/shell/captureReplaced.ts:109 (shownSource)
- scenario: Capture a story showing an embedded animated GIF after it advances. The common density-one path returns the original GIF rather than the decoded frame. The export starts that image over or displays its initial frame instead of the live frame.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the data URL shortcut serializes an animated resource as-is
- confidence: sure

## Breadcrumb deduplication erases a negative sign before a number
- where: packages/forge/src/shell/breadcrumb.ts:11 (WORD_GAP)
- scenario: A component titled `Controls/Offset 1` has a story named `Offset -1`. The separator expression consumes both the space and the minus sign after the word, so both labels become `offset1` and the breadcrumb drops the distinct story name.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a signed number is treated as a word joined by a dash
- confidence: sure

## Scroll capture changes the stacking order of overlapping descendants
- where: packages/forge/src/shell/captureScroll.ts:139 (movedBy)
- scenario: Two direct block children of a scrolling panel contain relatively positioned badges that overlap across the boundary between the blocks, with z-index 2 and 1 respectively. The blocks have no stacking contexts live, so the first badge paints above the second. The capture translates each block and creates separate stacking contexts. The later block and its badge then paint over the first badge.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: each translated block becomes an independent stacking context
- confidence: sure

## A modal's placeholder breaks selectors that inspect the modal's content
- where: packages/forge/src/shell/captureShadow.ts:109 (topLayerPlace)
- scenario: A light-DOM story styles a banner with `.form:has(dialog:modal .validation-error) > .banner`. The dialog opens on a validation error and the banner changes color. In the picture the marked dialog under the form has no descendants, and the populated copy is outside the form, so the banner loses its live styling.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the top-layer placeholder preserves the element but drops its descendants
- confidence: sure

## Mixed checkbox replacement shrinks content-box controls
- where: packages/forge/src/shell/captureLive.ts:51 (drawMixed)
- scenario: A story styles a native mixed checkbox with `box-sizing: content-box; width: 20px; height: 20px; padding: 4px`. When rendered with that padding, its border box is larger than 20px. The capture reads the content dimensions, switches to border-box sizing and zeros the padding, shrinking the checkbox and shifting nearby content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a computed content width is reused as an outer width
- confidence: likely

## A video scrubbed back to zero can be captured as its poster
- where: packages/forge/src/shell/captureReplaced.ts:134 (videoPixels)
- scenario: Load a paused video with a poster, seek forward with a scrubber and then back to zero without ever playing. The video is now showing its decoded frame at zero, but it is paused with an empty played range, so the capture substitutes the poster.
- evidence: read
- severity: low
- fix:
- size: design
- cause: playback history is used as a proxy for whether seeking dismissed the poster
- confidence: likely

## The capture fixture cannot distinguish transparent pixels from opaque black
- where: packages/forge/src/shell/capturePicture.fixture.ts:31 (pictureOf)
- scenario: A test checks a transparent region of a story picture with `Picture.at`. The helper returns `0,0,0` for both a transparent pixel and an opaque black pixel, so a black fill regression passes the same assertion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the pixel sampler discards alpha
- confidence: sure

## Scroll capture clips an absolute badge that escapes the live scroller
- where: packages/forge/src/shell/captureScroll.ts:111 (movesIn)
- scenario: A positioned card contains an overflow-auto panel. A badge inside one of the panel's static rows is absolutely positioned against the card and extends over the panel's edge. The panel does not clip it live because its containing block is outside the panel. The capture holds it inside the translated row, giving it a containing block inside the panel, so the panel clips it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: preserving position also changes the containing block used for clipping
- confidence: sure

## A late successful warm frame can leave the pool below capacity
- where: packages/forge/src/shell/framePool.ts:74 (onMessage)
- scenario: After two warm frames time out, two replacements are loading. The first replacement times out and reaches the miss limit, so its timeout does not schedule a refill. The other replacement says hello just afterward and resets the miss counter but never requests a refill. The pool keeps only one warm frame until a claim, so two trials opened together cannot both use warmed frames.
- evidence: read
- severity: low
- fix:
- size: line
- cause: successful hello clears the stop condition without rescheduling refill
- confidence: sure

## Files read

packages/forge/src/shell/breadcrumb.ts
packages/forge/src/shell/captureBaseline.ts
packages/forge/src/shell/captureControls.ts
packages/forge/src/shell/captureFlat.ts
packages/forge/src/shell/captureLive.ts
packages/forge/src/shell/captureMeasure.ts
packages/forge/src/shell/captureMotion.ts
packages/forge/src/shell/capturePicture.fixture.ts
packages/forge/src/shell/capturePseudos.ts
packages/forge/src/shell/captureReplaced.ts
packages/forge/src/shell/captureScroll.ts
packages/forge/src/shell/captureShadow.ts
packages/forge/src/shell/captureSheets.ts
packages/forge/src/shell/captureTopLayer.ts
packages/forge/src/shell/checkShellConfig.ts
packages/forge/src/shell/dependencies.ts
packages/forge/src/shell/documentInstrument.tsx
packages/forge/src/shell/followEdits.ts
packages/forge/src/shell/frameActions.ts
packages/forge/src/shell/frameLink.ts
packages/forge/src/shell/framePool.ts

<!-- done: 16 findings, files read: 21 -->
