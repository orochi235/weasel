## Scrolled inline boxes lose relative right and bottom offsets
- where: packages/forge/src/shell/captureScroll.ts:134 (movedBy)
- scenario: A span in a horizontal scroller has `position:relative;right:12px` and the scroller is 40px from its start. The copy replaces right with auto and applies only the scroll shift from the left, so the span paints 12px to the right of its live location. A bottom-only offset has the same problem vertically.
- evidence: read
- severity: medium
- size: function
- cause: relative movement is reconstructed from left and top alone
- confidence: sure

## Scrolling leaves preserved whitespace runs behind
- where: packages/forge/src/shell/captureScroll.ts:91 (movesIn)
- scenario: A preformatted horizontal scroller contains a span followed by a whitespace-only text node and has underlined text. The span moves with the captured offset but the preserved spaces and their underline stay at their original position.
- evidence: read
- severity: low
- size: line
- cause: trim treats all whitespace-only text nodes as nonpainting
- confidence: sure

## Scrolled text inputs overwrite authored side borders
- where: packages/forge/src/shell/captureControls.ts:46 (fillStandIn)
- scenario: A narrow text input keeps its native 2px inset top border but has an authored 4px solid red bottom border. Once its long value scrolls horizontally, the capture changes every side to 1px solid and adjusts every padding edge. The visible bottom border and box geometry change.
- evidence: read
- severity: medium
- size: function
- cause: one side's native border triggers a rewrite of every side
- confidence: sure

## A captured modal backdrop expands past its authored bounds
- where: packages/forge/src/shell/captureShadow.ts:141 (backdropOf)
- scenario: A story styles `dialog::backdrop` with `inset:0 auto 0 0;width:50vw` and a translucent color to shade only the left half. The capture forces inset zero and automatic dimensions before restating styles, so it shades the entire host.
- evidence: read
- severity: medium
- size: function
- cause: fixed backdrop geometry takes precedence over the live backdrop geometry
- confidence: sure

## Radio groups from different shadow roots merge in the picture
- where: packages/forge/src/shell/captureShadow.ts:89 (copyElement)
- scenario: Render two instances of a web component with a selected radio in each component's shadow root. Both radios are named `choice` and have no form owner. Flattening puts their copies in the same tree with the same name, so parsing the picture makes them one group and only the last is checked.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureLive.ts
- size: design
- cause: flattened radio names share a group across former shadow boundaries
- confidence: sure

## Sticky generated headers scroll out of the capture
- where: packages/forge/src/shell/captureScroll.ts:82 (pseudosOf)
- scenario: A scroller starts with a block `::before` styled `position:sticky;top:0`. At scrollTop 60 its live header still paints at the top. The pseudo branch leaves sticky positioning active at the copy's zero scroll offset and translates the header up 60px without any stuck-offset compensation.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureMeasure.ts
- size: design
- cause: generated boxes bypass sticky positioning compensation
- confidence: sure

## Rotated or mirrored scroll panels misplace sticky boxes
- where: packages/forge/src/shell/captureMeasure.ts:49 (stuckOffset)
- scenario: A scroller with `transform:rotate(90deg)` has a header stuck 60px below its flow position in the scroller's local coordinates. Its live client rect moves horizontally. Dividing each client-coordinate delta by a positive width or height ratio still yields horizontal motion, which the capture applies as a horizontal translation inside the rotated scroller.
- evidence: read
- severity: medium
- size: design
- cause: viewport displacement is converted with positive axis scales instead of the inverse transform
- confidence: sure

## Seeking a video back to zero can bring its poster back in the capture
- where: packages/forge/src/shell/captureReplaced.ts:134 (videoPixels)
- scenario: A paused video has a poster. Seek it to a later frame without playing, then seek it back to zero and wait for the seek to finish. Its played ranges are still empty, but the live element shows frame zero. The capture treats it as never having sought and paints the poster.
- evidence: read
- severity: medium
- size: design
- cause: currentTime and played ranges are treated as poster visibility
- confidence: sure

## Canvas pixels move underneath an inset shadow in the capture
- where: packages/forge/src/shell/captureReplaced.ts:52 (paintContent)
- scenario: An opaque canvas fills its content box and has a CSS inset shadow. Live bitmap pixels cover the inset shadow in the content box. The capture turns the bitmap into a background layer, which is painted underneath the inset shadow, so the shadow darkens those pixels.
- evidence: read
- severity: low
- size: design
- cause: replaced content and CSS backgrounds occupy different paint layers
- confidence: sure

## File inputs revert to their empty label in the capture
- where: packages/forge/src/shell/captureLive.ts:6 (keepInput)
- scenario: Choose a file in a story's native file input. The live control shows the selected filename. The capture clones the input with no file selection and shows the empty label instead.
- evidence: read
- severity: low
- size: design
- cause: the visible file-selection label has no serialized stand-in
- confidence: sure

## Scope roots that use indeterminate state stop matching in captures
- where: packages/forge/src/shell/captureSheets.ts:65 (liveCss)
- scenario: A story uses `@scope (label:has(input:indeterminate)) { span { color: red } }` and puts its checkbox in the mixed state. The copied checkbox gets an attribute for that state. The scope prelude is copied unchanged, so the span loses its red color even though the equivalent ordinary style selector would be rewritten.
- evidence: read
- severity: low
- size: function
- cause: only style rule selectors are rewritten
- confidence: sure

## Breadcrumbs can hide the difference between positive and negative values
- where: packages/forge/src/shell/breadcrumb.ts:11 (restatesTitle)
- scenario: A component titled `Examples/Temperature 5` has a variant named `Temperature -5`. The normalization removes the space and minus together, making the names equal. The breadcrumb displays only `Temperature 5` and hides which variant is open.
- evidence: read
- severity: low
- size: line
- cause: word-gap pattern also consumes a minus sign after whitespace
- confidence: sure

## Hot edits retain revision records for the lifetime of the workshop
- where: packages/forge/src/shell/followEdits.ts:42 (pendingEdits)
- scenario: Keep a workshop open and repeatedly save story edits. Every importers revision remains in the announced array after installation. Separately, edits handled by component-level HMR add filename sets to the named map, and each such revision stays there if no importers update ever follows. Both histories grow with saves even once their updates are over.
- evidence: read
- severity: low
- size: design
- cause: revision bookkeeping has no retirement for old or self-accepted updates
- confidence: sure

## Calling a retained audit function after the frame closes leaves its promise pending
- where: packages/forge/src/shell/frameLink.ts:276 (openLink)
- scenario: Read the connected trial's audit function from the frame registry, defer calling it, and scroll the trial far enough out of view to close the link before calling it. The retained function still inserts a request in the closed link's map and sends or queues it. No frame can answer and teardown already ran, so the promise never settles.
- evidence: read
- severity: low
- size: function
- cause: audit closures do not check if the link has closed
- confidence: sure

## Replacing media sources drops rules keyed to the original media attributes
- where: packages/forge/src/shell/captureReplaced.ts:124 (keepImage)
- scenario: A light-DOM story styles `img[srcset]` with a border and width. When the image is embedded from its selected URL, the copy turns its source into a `src` attribute and drops `srcset`, losing both rules. A video styled via `video[controls]` similarly loses that authored styling when its captured pixels replace the native controls.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureSheets.ts
- size: design
- cause: replacing media attributes also changes which author selectors match
- confidence: sure

## Hidden-overflow controls lose their reserved scrollbar gutter
- where: packages/forge/src/shell/captureControls.ts:27 (scrollbarsOf)
- scenario: A textarea with `overflow:hidden;scrollbar-gutter:stable` is programmatically scrolled to a highlighted line on a system with classic scrollbars. The live gutter narrows the area that wraps text. The capture reports a zero gutter and wraps its substitute with extra width, which can shift every line after the first wrap.
- evidence: read
- severity: low
- size: function
- cause: hidden overflow is excluded even when it reserves a gutter
- confidence: sure

## A flattened host can lose an explicit line height equal to its parent's used value
- where: packages/forge/src/shell/captureBaseline.ts:152 (bareElements)
- scenario: A light-DOM parent inside the story has `font-size:16px;line-height:1.5`. Its child shadow host has `font-size:12px;line-height:24px`. The baseline stand-in writes the parent's computed 24px as a length, so the bare candidate also computes 24px and the capture omits the host's line-height declaration. The unflattened parent in the picture retains the multiplier, which the flattened host inherits and uses as 18px.
- evidence: read
- severity: medium
- size: function
- cause: the baseline stand-in freezes inherited relative style into a used length
- confidence: sure

## Translating scrolled rows changes which overlapping child is on top
- where: packages/forge/src/shell/captureScroll.ts:139 (movedBy)
- scenario: In a scroll panel, a positioned row with automatic z-index has a badge with z-index 2 that overlaps a neighboring row with z-index 1. The badge paints on top live. The capture gives the first row a translate, which creates a stacking context at level zero and traps the badge beneath the neighboring row.
- evidence: read
- severity: medium
- size: design
- cause: representing scroll displacement with transforms creates stacking contexts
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

<!-- done: 18 findings, files read: 21 -->
