## Imported SVG sprites lose their ID-based styling and paint references
- where: packages/forge/src/shell/captureEmbed.ts:85 (embedUses)
- scenario: A story uses an external SVG symbol whose sprite stylesheet contains `#mark { fill: url(#gradient) }`. Capture prefixes the sprite's element IDs and rewrites references in attributes, but leaves the stylesheet's selector and gradient reference pointing at the old IDs. The captured symbol loses its fill.
- evidence: read
- severity: medium
- size: function
- cause: ID remapping skips stylesheets
- confidence: sure

## Successful responsive image probes leave their timeout running
- where: packages/forge/src/shell/captureEmbed.ts:117 (settleChoices)
- scenario: Capture a story with cached srcset images repeatedly. Every probe that decodes immediately still has a pending 15-second timer, so pending timers grow with the number of captures and responsive images until their deadlines pass.
- evidence: read
- severity: low
- size: function
- cause: losing timeout in Promise.race is never canceled
- confidence: sure

## Positioned boxes are rounded to the wrong anchor origin
- where: packages/forge/src/shell/captureMeasure.ts:129 (heldStyle)
- scenario: An absolutely held child has an untransformed anchor with a fractional width such as 100.5px. The center displacement uses the fractional live rectangle, but the conversion back to the anchor's left edge uses integer offsetWidth. The picture moves the child by half the rounding error.
- evidence: read
- severity: low
- size: function
- cause: mixing fractional rectangles and rounded layout sizes
- confidence: sure

## Resource embedding discards the density of already captured data images
- where: packages/forge/src/shell/captureEmbed.ts:119 (settleChoices)
- scenario: A decoded image with a 2x data URL candidate is intentionally restated by shownSource as a single density-qualified srcset. settleChoices treats that as an unresolved candidate set and rewrites it to a plain src. In a box that uses the image's intrinsic sizing, for example with object-fit:none, the picture uses the bitmap's full size instead of the density-adjusted size.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureReplaced.ts
- size: function
- cause: resolved density-qualified sources enter unresolved-image processing
- confidence: sure

## Scrollbar capture drops the corner where two bars meet
- where: packages/forge/src/shell/captureScrollbars.ts:82 (keepScrollbars)
- scenario: Scroll a box with two classic scrollbars and a painted `::-webkit-scrollbar-corner`. Capture draws the two tracks at client width and client height, leaving their intersection blank. The authored corner no longer appears.
- evidence: read
- severity: low
- size: function
- cause: synthesized tracks omit the scrollbar corner
- confidence: likely

## Scrolled textareas lose visibly styled scrollbars
- where: packages/forge/src/shell/captureShadow.ts:81 (copyElement)
- scenario: A textarea with a custom blue scrollbar track and green thumb has been scrolled. The stand-in preserves the space of the scrollbar but clips its inner viewport and never calls the scrollbar painter. The picture shows a blank gutter in place of the track and thumb.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureControls.ts
- size: function
- cause: scrolled-control copy bypasses scrollbar painting
- confidence: sure

## A cross-origin poster can be replaced by an unplayed video frame
- where: packages/forge/src/shell/captureReplaced.ts:124 (videoPixels)
- scenario: A paused video at its initial position has a decoded same-origin frame and is still showing a cross-origin poster served with CORS permission. The poster probe uses no crossorigin setting, so its canvas cannot be read. videoPixels falls through and returns the first frame, hiding the poster that the resource embedder could otherwise fetch.
- evidence: read
- severity: medium
- size: function
- cause: unreadable visible poster falls through to frame capture
- confidence: sure

## Supported CSS imports lose their named rules
- where: packages/forge/src/shell/captureSheets.ts:99 (importedCss)
- scenario: A stylesheet imports a font stylesheet with `supports(display: grid)`. The import grammar accepts a bare declaration, whereas the one-argument CSS.supports call requires the declaration in parentheses. Where the import applies live and defines the story's loaded font, capture rejects the import and the picture falls back to another font.
- evidence: read
- severity: medium
- size: line
- cause: import supports grammar passed directly to condition parser
- confidence: sure

## Sticky pseudo probes re-resolve content and can measure the wrong box
- where: packages/forge/src/shell/captureStickyPseudo.ts:19 (stickyPseudoOffset)
- scenario: A scrollable story has a sticky generated heading using an image or a counter as its content. The probe builds text from string tokens only. It measures an empty box, whose natural size and sticky constraint can differ from the visible pseudo-element's, so the picture can put the heading at the wrong offset.
- evidence: read
- severity: low
- size: function
- cause: substitute content preserves only string tokens
- confidence: sure

## Shadow-host compound selectors lose control styling in capture
- where: packages/forge/src/shell/captureSheets.ts:198 (shadowMatches)
- scenario: A component uses `:host(.wide).active input::-webkit-slider-thumb` to style the thumb of a range input inside its shadow root. The matcher consumes the host function then treats `.active input` as a descendant selector inside the shadow root. The rule never marks the range input when only the host has the class.
- evidence: read
- severity: medium
- size: function
- cause: conditions on the host compound are parsed as descendants
- confidence: sure

## Backdrop gradients are reframed to the story's size
- where: packages/forge/src/shell/captureShadow.ts:189 (backdropBounds)
- scenario: A modal uses a viewport-filling backdrop with a red-to-blue horizontal gradient. A 300px story at the left edge of a 1200px viewport sees only the first quarter of that gradient live. Capture replaces the backdrop's viewport-sized paint box with a story-sized one, showing the whole gradient in the story.
- evidence: read
- severity: medium
- size: function
- cause: clipping shortcut changes the backdrop's paint box
- confidence: sure

## Captured videos with readable frames lose their native controls
- where: packages/forge/src/shell/captureReplaced.ts:51 (copyMedia)
- scenario: A story renders a paused same-origin video with the controls attribute and a visible play bar. Capture reads the video frame into an image and strips controls. The picture contains only the video pixels, with no visible play bar.
- evidence: read
- severity: medium
- size: design
- cause: image substitution captures media pixels alone
- confidence: sure

## Same-page absolute SVG use references fail in exported pictures
- where: packages/forge/src/shell/captureEmbed.ts:76 (embedUses)
- scenario: A story builds a use element whose href is the current page URL plus `#star`, referring to a symbol in the story. The symbol is copied, but the embedder fetches the HTML page as if it were an external SVG sprite and leaves the absolute href unchanged. The exported SVG image cannot load that page, so the star disappears.
- evidence: read
- severity: medium
- size: function
- cause: same-page URL localization skips use elements
- confidence: sure

## Case-folding a Greek breadcrumb can leave a redundant story step
- where: packages/forge/src/shell/breadcrumb.ts:13 (bare)
- scenario: The title segment is `Καλός` and the story is named `ΚΑΛΟ Σ`. Removing the gap should make these equivalent under the documented case-and-word-joining comparison. The isolated capital sigma lowercases to ordinary sigma before the gap is removed, and the title ends with final sigma, so both labels appear.
- evidence: read
- severity: low
- size: line
- cause: context-sensitive lowercasing precedes gap removal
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
<!-- done: 14 findings, files read: 25 -->
