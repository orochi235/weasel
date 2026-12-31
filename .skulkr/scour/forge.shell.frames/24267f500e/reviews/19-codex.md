## Imported SVG sprites lose stylesheet references and can restyle the story
- where: packages/forge/src/shell/captureEmbed.ts:85 (embedUses)
- scenario: A same-origin sprite contains a style element with an ID selector or a rule using url(#gradient). Capture prefixes the IDs but leaves the stylesheet unchanged, so the referenced symbol loses its styling. A generic selector such as path can also start matching the story's other inline SVGs once the stylesheet is inserted into the story document.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: sprite stylesheets are copied without rewriting or scoping
- confidence: sure

## Scrolled flex and grid containers lose their external layout role
- where: packages/forge/src/shell/captureScroll.ts:98 (keepScroll)
- scenario: A scrolled inline-flex story element aligned on a surrounding text baseline is replaced by an inline-block wrapper. Its real flex baseline is replaced by the bottom edge of the overflow-hidden wrapper, shifting the element relative to adjacent text. A scrolled flow-root list item similarly loses its list-item display and marker.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unconditional wrapper display substitution
- confidence: sure

## Reverse-column scrollbars place the thumb at the opposite end
- where: packages/forge/src/shell/captureScrollbars.ts:77 (keepScrollbars)
- scenario: In a flex column-reverse message list, scrollTop is zero at the bottom and becomes negative as the reader scrolls toward the top. The vertical track passes no reverse flag and uses the absolute offset, so capture draws the thumb near the top when the reader is near the bottom.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: reverse scroll origin is only handled on the horizontal axis
- confidence: likely

## Top-layer elements lose custom properties inherited from their original parent
- where: packages/forge/src/shell/captureShadow.ts:154 (copyTopLayer)
- scenario: A wrapper sets --thumb:lime, and a modal inside it has a slider styled with input::-webkit-slider-thumb { background:var(--thumb) }. Capture appends the modal to the story host. Custom-property copying skips the modal's equal-to-parent value, so the retained slider rule references a missing property in the picture.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: custom property comparison uses live DOM ancestry after reparenting
- confidence: sure

## Rules for parts inside container queries are decided again in a different layout
- where: packages/forge/src/shell/captureSheets.ts:105 (groupCss)
- scenario: A story outside its own named size container shows a slider whose thumb is green under a matching container query. The retained selector targets the right input, but capture keeps the query and omits the outside container. The picture falls back to its default thumb.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: container conditions are retained without their live query context
- confidence: sure

## Host-context selectors lose native part styles in shadow captures
- where: packages/forge/src/shell/captureSheets.ts:193 (shadowMatches)
- scenario: In Chromium a shadow stylesheet uses :host-context(.compact) input::-webkit-slider-thumb and the host sits inside a compact workshop panel. The live slider uses the custom thumb, but the matcher only handles :host and :host(). The fallback ShadowRoot query cannot evaluate :host-context() against the host's ancestors, so the thumb rule vanishes from capture.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: shadow matching omits host-context
- confidence: sure

## Shadow scopes that depend on the host stop matching after capture
- where: packages/forge/src/shell/captureSheets.ts:112 (groupCss)
- scenario: A shadow stylesheet scopes a slider-thumb rule to a .preview wrapper under :host(.themed). The emitted scope still depends on :host(.themed), which cannot match in the flattened picture. The intended slider falls back to its native thumb.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: shadow scope prelude survives shadow flattening
- confidence: likely

## Scrolled textareas lose rules for their native scrollbars
- where: packages/forge/src/shell/captureShadow.ts:81 (copyElement)
- scenario: With space-taking scrollbars, a tall textarea is scrolled halfway down. Capture replaces it with a clipped viewport of the live client width, leaving the gutter, but the early stand-in branch never paints a scrollbar and never registers a copy for retained rules. The gutter is empty where the live textarea has a track and thumb.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureControls.ts
- size: function
- cause: scrolled control branch bypasses scrollbar capture
- confidence: sure

## Dense image captures discard decoded pixels before export
- where: packages/forge/src/shell/captureReplaced.ts:69 (shownSource)
- scenario: A normal 2x srcset PNG decodes at 200 by 200 for a 100 by 100 CSS image. Capture rasterizes it at the density-corrected naturalWidth and naturalHeight of 100 by 100. The result has already lost detail when a high-density client renders the exported SVG.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: layout dimensions used as bitmap dimensions
- confidence: sure

## A failed poster pixel read substitutes the video's first frame
- where: packages/forge/src/shell/captureReplaced.ts:113 (videoPixels)
- scenario: A paused video is still showing an external poster whose server permits a CORS fetch, while its local video has loaded frame zero. The poster probe has no crossorigin mode, so its draw cannot be read, and capture returns the frame pixels. The replacement image then loses its poster URL, bypassing the later resource embedding path that could have fetched the poster.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureEmbed.ts
- size: function
- cause: unavailable poster treated as dismissed poster
- confidence: sure

## Responsive image decoding leaves a timeout armed after success
- where: packages/forge/src/shell/captureEmbed.ts:117 (settleChoices)
- scenario: A lazy responsive image has not chosen a source when a capture is requested. Its detached probe decodes promptly, but the 15-second timeout stays armed. Capturing a gallery leaves one pending timer per probed image after the capture has returned.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: losing timeout is never cleared
- confidence: sure

## Scrolled absolute children with their own CSS zoom move by the wrong amount
- where: packages/forge/src/shell/captureScroll.ts:60 (keepPositions)
- scenario: A positioned nested scroller scrolls down by 30 CSS pixels and contains an absolutely positioned badge with zoom:2 and top:40px. The picture subtracts 30 from the badge's top in the badge's own units, moving it 60 scroller pixels. The live scroll moves it 30.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: scroller displacement applied in the child's zoomed coordinates
- confidence: likely

## Sticky generated labels using attr() are measured as empty boxes
- where: packages/forge/src/shell/captureStickyPseudo.ts:24 (stickyPseudoOffset)
- scenario: A scrolled panel renders a sticky ::before badge using content:attr(data-label), a constrained inline width, and bottom:0. The probe only copies CSS string tokens and has no source attribute. When the live label wraps, the probe still has no text, so its height and bottom-sticky displacement differ from the label's.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: generated content probe handles only literal strings
- confidence: likely

## An inline SVG containing block is skipped when measuring local displacement
- where: packages/forge/src/shell/captureMeasure.ts:35 (linearTransform)
- scenario: A transformed inline SVG contains a foreignObject with a scrolling HTML panel and a sticky child. Capture skips the SVG transform in the ancestor walk because its display is inline. With a scale of two, the measured viewport-space sticky displacement is applied as twice the required layout displacement.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: inline transform exclusion ignores transformable inline elements
- confidence: likely

## Full-viewport backdrops are resized to the story before their paint is resolved
- where: packages/forge/src/shell/captureShadow.ts:189 (backdropBounds)
- scenario: A modal uses a full-viewport backdrop with a red-to-blue horizontal gradient. A 400-pixel story near the left side of a 1200-pixel viewport should show only the left portion of that gradient. Capture fits the backdrop box to the story and paints the whole gradient across 400 pixels.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: full-viewport shortcut changes the backdrop paint box
- confidence: sure

## Selected file labels use the wrong button dimension in vertical writing
- where: packages/forge/src/shell/captureFile.ts:46 (drawFileInput)
- scenario: A selected file input in vertical writing mode has an authored file button whose physical width and height differ. The label's inline offset uses the button's physical width even though the inline axis is vertical. The label can overlap the button or leave a gap.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: physical dimensions used as logical button dimensions
- confidence: likely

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

<!-- done: 16 findings, files read: 25 -->
