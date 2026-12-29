## Scroll compensation drags viewport-fixed pseudo-elements with their parents
- where: packages/forge/src/shell/captureScroll.ts:74 (pseudosOf)
- scenario: Scroll an overflow:auto panel containing a static block with a position:fixed ::after badge. Live, the badge is fixed to the viewport. The export translates the block, creating a new fixed-position containing block, then skips its pseudos because the block has already moved. The badge is drawn relative to the translated block.
- evidence: read
- severity: medium
- size: design
- cause: pseudo boxes bypass the held-position path
- confidence: sure

## Scrolled textarea exports lose the horizontal scrollbar gutter
- where: packages/forge/src/shell/captureControls.ts:56 (fillStandIn)
- scenario: Scroll a wrap=off textarea with long lines and enough rows to show both classic scrollbars. The export hides the real scrollbars and compensates only for the vertical one. The text can paint into the area occupied by the horizontal scrollbar live, exposing part of a line that should be clipped.
- evidence: read
- severity: medium
- size: function
- cause: stand-in omits the bottom scrollbar inset
- confidence: likely

## A failed video poster prevents capture of an available video frame
- where: packages/forge/src/shell/captureReplaced.ts:134 (videoPixels)
- scenario: Capture a paused video at time zero with a poster URL that failed to load and a decoded first frame. The poster branch returns undefined as soon as the temporary poster image has no natural width. The decoded frame is never attempted and the resulting SVG image cannot load the original video source.
- evidence: read
- severity: medium
- size: line
- cause: poster branch returns before falling back to decoded video
- confidence: likely

## Shadow popovers paint in DOM order instead of opening order
- where: packages/forge/src/shell/captureTopLayer.ts:38 (topLayerOrder)
- scenario: Put two overlapping manual popovers in an open shadow root and open the second DOM sibling, then the first. The window listener cannot see their noncomposed beforetoggle events and the hit-test fallback only handles modals. Both rank zero, so the second sibling paints over the first in the export even though the first was opened last.
- evidence: read
- severity: medium
- size: design
- cause: opening-order tracking stops at shadow boundaries
- confidence: sure

## Held elements use viewport bounding-box offsets as local offsets under rotation
- where: packages/forge/src/shell/captureMeasure.ts:64 (heldStyle)
- scenario: A scrolled panel contains a static wrapper rotated 90 degrees and needs to preserve a held top-layer or positioned box against a rotated capture anchor. Under a rotated story host, a viewport displacement along x corresponds to local y. The helper divides viewport x and y independently by scalar size ratios and then uses them directly as CSS left and top, putting the exported box on the wrong axis.
- evidence: read
- severity: medium
- size: design
- cause: viewport-to-local conversion has no axis rotation
- confidence: likely

## Captured scoped rules stop matching around mixed checkboxes
- where: packages/forge/src/shell/captureSheets.ts:65 (liveCss)
- scenario: A story uses `@scope (.row:has(:indeterminate)) { .label { color: orange } }` to style a mixed-checkbox label. Capture adds a mixed marker to the checkbox but only rewrites selectors in CSSStyleRule. The scope root still tests the native pseudo-class, so the label loses its color in the export.
- evidence: read
- severity: medium
- size: function
- cause: state-selector rewriting omits scope boundaries
- confidence: sure

## Namespace-qualified rules lose their namespace when copied after another sheet
- where: packages/forge/src/shell/captureSheets.ts:39 (liveSheetCss)
- scenario: A story uses a second stylesheet beginning with an @namespace declaration and styles an inline SVG using a prefixed selector. Each sheet is valid on its own. The capture concatenates their text into a single stylesheet, where @namespace after the first sheet's style rules is invalid, and the prefixed selector stops matching.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyMarks.ts
- size: design
- cause: stylesheet-local namespace declarations are concatenated
- confidence: sure

## Captures retain stale styling on light-DOM siblings of a shadow host
- where: packages/forge/src/shell/captureShadow.ts:67 (copyElement)
- scenario: A web component has light children with slot attributes and shadow children that render through slots, and a sibling status label is styled with `x-picker:has(> [slot=selection]) + .status`. The light child is moved under the copied slot or omitted, so the selector stops matching even though the status label was orange live. The label remains on the stylesheet-driven capture path.
- evidence: read
- severity: medium
- size: design
- cause: composed tree replaces selector-visible light DOM
- confidence: sure

## Hot edits accumulate revision records for the lifetime of the workshop
- where: packages/forge/src/shell/followEdits.ts:39 (pendingEdits)
- scenario: Leave a dev workshop open while repeatedly saving a story. Every announced importers revision remains in the array after its importer is in use. A story edit accepted by React Fast Refresh without an importers update also leaves its filename set in the map for that timestamp. Stale callbacks need rejection and invalidate can be delayed, but neither structure has a bound or retires obsolete entries.
- evidence: read
- severity: medium
- size: design
- cause: no retirement of historical HMR bookkeeping
- confidence: sure

## Picture fixture samples the wrong pixels on a scrolled story
- where: packages/forge/src/shell/capturePicture.fixture.ts:31 (pictureOf)
- scenario: Give the fixture a 200px-tall story whose main .fg-story__scroll contains a red box at content y=100. Scroll the main scroller down by 80px, then sample the red box. Its live top is now near y=20, but the SVG image contains the whole story and paints the box at content y=100. The fixture samples near image y=20.
- evidence: read
- severity: low
- size: function
- cause: live viewport coordinates used on a full-content image
- confidence: sure

## Breadcrumb matching can drop a distinct negative-number story label
- where: packages/forge/src/shell/breadcrumb.ts:11 (restatesTitle)
- scenario: Use the component title `Examples/Level 1` and story name `Level -1`. Both labels normalize to `level1` because the space and minus sign are removed together. The breadcrumb uses the positive component title as the story's final label, hiding the negative value.
- evidence: read
- severity: low
- size: function
- cause: numeric sign treated as a word separator
- confidence: sure

## Radio groups from separate shadow roots merge in the picture
- where: packages/forge/src/shell/captureShadow.ts:89 (copyElement)
- scenario: Render two instances of a component with an open shadow root containing a checked radio named choice, with neither radio inside a form. Both radios are checked live because their tree roots differ. The export flattens both into the same tree, preserves the shared name, and writes both checked attributes. The picture's native radio grouping can uncheck one of the two controls.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureLive.ts
- size: design
- cause: flattening erases native radio-group boundaries
- confidence: likely

## Flattened shadow elements keep hover and focus styles that light-DOM copies lose
- where: packages/forge/src/shell/captureShadow.ts:154 (restate)
- scenario: Focus a web component's shadow input with a `:focus` background and export the story. Restating the live computed style writes the focused background permanently into the picture. An equivalent light-DOM input remains stylesheet-driven, is not focused in the image, and shows its resting background. The capture's own pseudo-element policy describes a picture with nothing hovered or focused.
- evidence: read
- severity: medium
- size: design
- cause: restatement freezes transient selector state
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

<!-- done: 13 findings, files read: 21 -->
