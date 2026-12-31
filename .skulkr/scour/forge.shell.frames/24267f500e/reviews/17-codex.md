## Capture turns explicit colors into colors that follow descendants
- where: packages/forge/src/shell/captureBaseline.ts:99 (sampleOf)
- scenario: A red parent sets an explicit red text-fill color and contains a child with blue color. When the parent is restated, its explicit red fill becomes currentcolor, and the comparison can omit the child's inherited red fill because it matches the live parent's explicit red in the sample. The picture paints the child blue instead of red.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: computed color equality is treated as evidence of a currentcolor dependency
- confidence: likely

## Responsive image captures leave timeout callbacks pending after decode
- where: packages/forge/src/shell/captureEmbed.ts:117 (settleChoices)
- scenario: Capture a story with several responsive images that decode promptly. Each decode wins its race, but each losing timeout remains scheduled for fifteen seconds. Repeated captures accumulate callbacks even after the images have settled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: uncancelled race timeout
- confidence: sure

## Responsive image embedding discards the density preserved by capture
- where: packages/forge/src/shell/captureEmbed.ts:110 (settleChoices)
- scenario: A decoded picture shows an inline 2x data image. shownSource preserves its intrinsic size using a lone density-qualified srcset candidate, but settleChoices processes the copy again and replaces that candidate with a plain src. The picture loses the density-corrected intrinsic dimensions used by object-fit:none or scale-down.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureReplaced.ts
- size: function
- cause: settled responsive sources are indistinguishable from unsettled sources
- confidence: sure

## Sticky boxes can be skipped below an absolutely positioned child of a static scroller
- where: packages/forge/src/shell/captureScroll.ts:69 (keepPositions)
- scenario: A static overflow:auto scroller sits in a relative wrapper. An absolutely positioned child uses that wrapper as its containing block, while a sticky child inside the absolute box uses the nearer scroller as its scrollport. The capture clears sticks when the absolute containing block lies outside the scroller, so the sticky child is left to resolve against the reconstructed scroll position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sticky scrollport tracking depends on absolute containing block tracking
- confidence: likely

## Left-side scrollbars are inferred from direction instead of measured insets
- where: packages/forge/src/shell/captureScrollbars.ts:78 (keepScrollbars)
- scenario: A vertical-writing scroller has a left-side vertical bar with direction:ltr. The measured client inset places the content to the right of the bar, but the capture paints the bar beyond the right edge of the scrollport.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scrollbar side inferred from direction alone
- confidence: likely

## Scrolled textarea captures reserve scrollbar space but omit the scrollbar
- where: packages/forge/src/shell/captureControls.ts:62 (fillStandIn)
- scenario: Scroll a long textarea on a system with classic scrollbars. The stand-in is sized to the live client area and the outer box gets overflow:hidden, leaving an empty gutter where the live scrollbar and thumb were visible.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureScrollbars.ts
- size: function
- cause: the text-control path reconstructs the viewport without its scrollbar paint
- confidence: sure

## Same-document SVG uses with an absolute href disappear
- where: packages/forge/src/shell/captureEmbed.ts:73 (embedUses)
- scenario: A story puts a symbol in its inline SVG and points a use at the current document URL plus the symbol's fragment. The live document resolves the symbol. Capture fetches the page as an external sprite, finds HTML rather than an SVG root and leaves the external href, which cannot load in the SVG image.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: SVG use embedding lacks the same-document fragment rewrite used by CSS and image URLs
- confidence: sure

## Styles inside an embedded SVG sprite lose references after IDs are renamed
- where: packages/forge/src/shell/captureEmbed.ts:87 (embedUses)
- scenario: A same-origin SVG sprite defines a gradient and fills an exported symbol via a style rule containing url(#gradient). Capture prefixes the gradient ID and rewrites attributes but leaves the style element's fragment unchanged. The symbol loses its gradient.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sprite ID remapping only visits attributes
- confidence: sure

## Scrolled list items lose their marker
- where: packages/forge/src/shell/captureScroll.ts:103 (keepScroll)
- scenario: Scroll a height-limited list item with overflow:auto and a visible outside marker. The capture replaces the list item's outer display with flow-root and places list-item on its shifted inner wrapper. The marker can scroll out of view or be clipped by the outer box instead of staying beside the live list item.
- evidence: read
- severity: low
- fix:
- size: function
- cause: list-item box generation moves from the scroll container to its content
- confidence: likely


## Captured SVG sprites do not carry their relative image resources
- where: packages/forge/src/shell/captureEmbed.ts:145 (embedResources)
- scenario: An external SVG symbol contains an image whose href is relative to the sprite file. Capture enumerates images and styles before embedUses inserts that sprite. The inserted image keeps its relative URL and disappears in the SVG image capture, where external resources cannot load.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resource discovery precedes sprite expansion
- confidence: sure

## Scrolled input stand-ins omit the browser's control parts
- where: packages/forge/src/shell/captureShadow.ts:81 (copyElement)
- scenario: A focused search field with a long query is scrolled horizontally and shows its native clear button or an authored search cancel button. The early stand-in path draws only a text box and skips both the copies map and pseudo handling, so the button disappears.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureControls.ts
- size: design
- cause: scrolled control replacement skips native parts and kept-rule registration
- confidence: sure

## Open top-layer elements inherit custom properties from the wrong parent
- where: packages/forge/src/shell/captureShadow.ts:153 (copyTopLayer)
- scenario: An open popover inside a wrapper inherits a custom property from the wrapper and uses it to style a number input's spin button. Capture reparents the popover to the story host. keepVars compares the popover against its live wrapper, so it omits the inherited variable and the kept pseudo rule loses its value.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: custom property copying uses live inheritance after a copy is reparented
- confidence: sure

## Authored pseudo rules inside a scope can lose their scope root
- where: packages/forge/src/shell/captureSheets.ts:114 (groupCss)
- scenario: An ancestor outside the story establishes an @scope root for a rule styling the story's range thumb. The rule works live, but capture keeps the original scope wrapper and asks the picture to match it again. Since the outside ancestor is absent from the picture, the thumb loses its authored styling.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scoped pseudo rules are evaluated against the reduced capture tree
- confidence: sure

## An in-flight frame state write can undo a newer trial reset
- where: packages/forge/src/shell/frameLink.ts:188 (receive)
- scenario: A frame posts a state write, then the shell resets the trial and sends an inputs update carrying the reset before receiving the write. The older sequence keeps the handler from updating current.sent, but the handler still writes the old state into the trial. The next input effect sends that obsolete state back to the frame and undoes the reset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sequence checking does not protect newer trial state from stale writes
- confidence: sure

## A warm frame can reopen a pool that has reached its miss limit
- where: packages/forge/src/shell/framePool.ts:73 (createFramePool)
- scenario: With the default two slots, the first two frames time out. Of the next two, one times out and brings the consecutive miss count to three while the other still has time to say hello. If the remaining frame answers, its hello resets the count and future claims start warming frames again, despite the documented cutoff at three misses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a late success resets the terminal miss count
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

<!-- done: 15 findings, files read: 25 -->
