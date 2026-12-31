## External SVG sprites lose ID-based stylesheet rules
- where: packages/forge/src/shell/captureEmbed.ts:73 (embedUses)
- scenario: A story shows a same-origin sprite symbol whose SVG stylesheet uses `#body { fill: red }` or `fill: url(#gradient)`. Capture prefixes the sprite IDs and attribute references, but leaves stylesheet text intact, so the exported icon loses those fills.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stylesheet text omitted from ID remapping
- confidence: sure

## A frozen responsive data image loses its pixel density
- where: packages/forge/src/shell/captureEmbed.ts:110 (settleChoices)
- scenario: A decoded 2x data-URL image is frozen by shownSource as a one-candidate srcset to preserve its density. settleChoices treats that as an unresolved candidate set and rewrites it to src. The image's intrinsic dimensions double in the export, which changes painting with object-fit: none even when the outer dimensions were restated.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/captureReplaced.ts
- size: function
- cause: responsive fallback treats frozen srcset as unresolved
- confidence: sure

## External SVG sprite images and styles miss resource embedding
- where: packages/forge/src/shell/captureEmbed.ts:145 (embedResources)
- scenario: A same-origin external sprite uses an image file inside a symbol. Capture inventories resources before importing the sprite, so the image still names an external file in the export, where it cannot load. Relative sprite resources would also need to resolve against the sprite URL.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resource inventory precedes sprite import
- confidence: sure

## Fast responsive-image probes leave timeout callbacks queued
- where: packages/forge/src/shell/captureEmbed.ts:117 (settleChoices)
- scenario: Capturing a story with many responsive images schedules a 15-second timer per probe. Even when every decode settles immediately and the capture returns, every losing timer remains scheduled. Repeated captures accumulate timers for the whole delay.
- evidence: read
- severity: low
- fix:
- size: line
- cause: race timeout is never cleared
- confidence: sure

## Decoded video captures drop visible native controls
- where: packages/forge/src/shell/captureReplaced.ts:42 (copyMedia)
- scenario: A story renders a paused video with controls visible, such as a video awaiting its first play with a decoded poster. Capture replaces it with an img containing only the poster or frame pixels, and strips controls. The playback controls displayed in the live story are missing from the exported picture.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts
- size: design
- cause: video bitmap substitutes for the entire rendered control
- confidence: sure

## Scoped control rules disappear with ancestors outside the story
- where: packages/forge/src/shell/captureSheets.ts:112 (groupCss)
- scenario: An outer app wrapper supplies an `@scope (.theme)` for a story input's `::-webkit-slider-thumb`. Unlike an ordinary part selector, the scoped rule is kept verbatim. The copy does not include the outer .theme element, so the custom thumb paint is missing.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scoped part selectors are evaluated in the export tree
- confidence: sure

## Local hot updates grow pending edit history indefinitely
- where: packages/forge/src/shell/followEdits.ts:39 (pendingEdits)
- scenario: Edit a React component used by a story that Vite refreshes at its own hot boundary. The plugin reports the affected story, but the update names no importers revision, leaving its timestamp and file set in named. An ongoing editing session retains every such edit. Edits that do reach the importers also grow announced without pruning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: revision history has no retirement path
- confidence: sure

## A scrolled textarea loses its visible scrollbar
- where: packages/forge/src/shell/captureControls.ts:39 (fillStandIn)
- scenario: Scroll a multi-line textarea with a visible classic scrollbar. Capture substitutes a box with overflow hidden and sizes its inner viewport to clientWidth and clientHeight. This reserves the original bar's space, but no bar or thumb is painted there. This path skips the scrollbar drawing used for ordinary scrollers.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts, packages/forge/src/shell/captureScrollbars.ts
- size: function
- cause: text-control stand-in preserves the scrollport but omits scrollbar paint
- confidence: sure

## Sticky probes drop generated images when measuring
- where: packages/forge/src/shell/captureStickyPseudo.ts:24 (stickyPseudoOffset)
- scenario: A horizontal scroller has a sticky ::before containing a generated image with intrinsic width and right: 0. The probe replaces that image with empty text and uses its narrower box to measure when the right constraint engages. The actual pseudo in the export keeps its image but receives the probe's incorrect sticky displacement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: probe substitutes only quoted strings for generated content
- confidence: sure

## Document and shadow scrollbar rules can resolve in opposite order
- where: packages/forge/src/shell/captureSheets.ts:152 (keptRules)
- scenario: A custom element styles its own scrollbar with a normal shadow rule such as `:host::-webkit-scrollbar-thumb`, and the outer document styles the same thumb with a normal type selector. Live, the outer encapsulation context wins. Capture rewrites both rules onto the same flat document where the shadow rule's higher specificity wins, changing the thumb.
- evidence: read
- severity: low
- fix:
- size: design
- cause: rule rewriting preserves specificity but drops encapsulation context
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
<!-- done: 10 findings, files read: 25 -->
