## A still capture can restart an animation declared with an important inline longhand
- where: packages/forge/src/shell/captureMotion.ts:43 (holdFrame)
- scenario: A light-DOM element uses inline `animation: pulse 1s` with both `animation-name: pulse !important` and `animation-duration: 1s !important`. Capture it after the animation finishes with no fill, when there is no active effect to hold. The mixed-priority shorthand reports an empty priority. The important name and duration survive the capture reset and the finished pulse can start again in the picture.
- evidence: read
- severity: low
- size: line
- cause: shorthand priority used to detect important longhands
- confidence: likely

## A stable scrollbar gutter is subtracted twice from a flattened box
- where: packages/forge/src/shell/captureControls.ts:26 (scrollbarsOf)
- scenario: On a browser with classic scrollbars, a content-box element in a shadow root uses `overflow: hidden; scrollbar-gutter: stable; width: 200px`. Its resolved width excludes the reserved gutter. The scrollbar measurement returns zero for hidden overflow, so flattening writes the smaller width back as the declared width and the browser reserves the gutter again. The box narrows and its contents can wrap differently.
- evidence: read
- severity: medium
- size: line
- cause: hidden overflow excluded from gutter measurement
- confidence: likely

## Capturing a responsive image removes the siblings that its CSS selectors count
- where: packages/forge/src/shell/captureReplaced.ts:128 (keepImage)
- scenario: A picture contains one source and an image styled with `picture img:nth-child(2)`, for example to give it a width or border. Once the selected image is embedded, the capture removes the source, so the image no longer matches that selector and its layout or paint changes. Making the source inert would preserve its position in the tree.
- evidence: read
- severity: medium
- size: function
- cause: source elements deleted to stop candidate selection
- confidence: sure

## Capturing a video changes which attribute selectors match it
- where: packages/forge/src/shell/captureReplaced.ts:150 (keepVideo)
- scenario: A paused video with a decoded poster has a story rule `video[controls] { border-radius: 12px }`. Capturing the poster removes the controls attribute, so the picture loses the rounded corners. Rules on `[poster]` or `[src]` likewise stop matching when those attributes are removed.
- evidence: read
- severity: medium
- size: design
- cause: live attributes removed while the copy still relies on story selectors
- confidence: sure

## A nested scroller's directly generated sticky box is captured at its flow position
- where: packages/forge/src/shell/captureScroll.ts:76 (pseudosOf)
- scenario: Give a scrolling panel a block `::before` header with `position: sticky; top: 0` and scroll past the header's original position. The pseudo path applies the full negative scroll translation with no sticky correction, so the header shifts out of view instead of staying pinned as the live header does.
- evidence: read
- severity: medium
- size: design
- cause: generated boxes bypass sticky positioning correction
- confidence: sure

## Fixed pseudo-elements move with their scrolling ancestor
- where: packages/forge/src/shell/captureScroll.ts:76 (pseudosOf)
- scenario: Inside a nested scrolling panel, put a static block whose `::after` is a viewport-fixed badge. The scroller does not move that badge live. The capture translates the block and thereby makes it a containing block for its fixed descendants. The walk skips the pseudo once it enters the translated block, so the badge ends up anchored to that block and moves with it.
- evidence: read
- severity: medium
- size: design
- cause: fixed generated boxes bypass containing-block compensation
- confidence: sure

## A transformed scroller gives sticky compensation in the wrong coordinate system
- where: packages/forge/src/shell/captureMeasure.ts:14 (scaleOf)
- scenario: Rotate a scroll panel by 90 degrees, scroll it vertically, and capture its sticky heading. The heading's sticky displacement is horizontal in the viewport rects. Dividing each viewport component by a width or height ratio leaves the displacement horizontal, which the copy then interprets as its own local horizontal displacement and rotates again. The correction should be in the scroller's local axes.
- evidence: read
- severity: medium
- size: design
- cause: bounding-box ratios used in place of an inverse transform
- confidence: sure

## A flattened shadow scroller drops its custom scrollbar styling
- where: packages/forge/src/shell/captureShadow.ts:58 (copyElement)
- scenario: An open-shadow component styles `::-webkit-scrollbar` and `::-webkit-scrollbar-thumb` on a scrollable list, a common way to theme scrollbars in Chromium. The rules stay inside the shadow root, but the flattened copy only restates the pseudos in FLAT_PSEUDOS. The picture shows default scrollbar colors and can also have a different content width if the thumb's track was assigned a width.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureFlat.ts, packages/forge/src/shell/capturePseudos.ts
- size: design
- cause: scrollbar pseudos omitted from shadow flattening
- confidence: sure

## A later shadow-root popover paints beneath an earlier light-DOM popover
- where: packages/forge/src/shell/captureTopLayer.ts:38 (topLayerOrder)
- scenario: Open two overlapping manual popovers in order, first in light DOM and then inside an open shadow root. The tracker hears only the first open, and the hit-testing fallback is for modals only. The newer popover sorts at zero, so the capture puts the older one in front.
- evidence: read
- severity: low
- size: design
- cause: shadow popover opens never enter the order tracker
- confidence: sure

## Top-layer selectors in a scope boundary stop matching in the capture
- where: packages/forge/src/shell/captureSheets.ts:65 (liveCss)
- scenario: A light-DOM panel uses `@scope (.panel) to (dialog:modal + .notice) { p { color: red } }` to exclude paragraphs in the notice while the preceding dialog is modal. The clone of that dialog in the panel has only the capture's modal marker. Since the scope limit is copied verbatim, the notice is no longer excluded and its paragraphs turn red.
- evidence: read
- severity: low
- size: function
- cause: selector rewriting limited to CSSStyleRule.selectorText
- confidence: sure

## Moving plain text through a scrolled panel can add a styled layout item
- where: packages/forge/src/shell/captureScroll.ts:147 (applyMove)
- scenario: A horizontally scrolled flex row starts with plain text and styles its element children with `.row > * { flex: 0 0 160px }`. The text lays out as a short anonymous flex item live. The capture wraps it in a real element that matches the child rule, so it becomes 160 pixels wide and later items are displaced even after the scroll offset is applied.
- evidence: read
- severity: medium
- size: function
- cause: text offset wrapper matches the story's element child selectors
- confidence: sure

## A long-lived workshop retains every HMR revision
- where: packages/forge/src/shell/followEdits.ts:40 (pendingEdits)
- scenario: Keep the workshop open while repeatedly saving story files and components. Even after the replacement importers arrive, every announced timestamp remains in the array. Edits accepted by a component without ever reaching the importers also remain in the named map with their story paths. Both histories grow for the lifetime of the workshop.
- evidence: read
- severity: low
- size: design
- cause: obsolete HMR bookkeeping has no retention bound
- confidence: sure

## An earlier asynchronous action can overwrite the current render fault
- where: packages/forge/src/shell/frameLink.ts:240 (receive)
- scenario: Press a story action that returns a pending promise, then change a config knob so the frame's render throws. After the shell records that blocking fault, let the earlier action reject. The action fault has no input sequence, so it replaces the current render failure and keeps the link blocked, while the frame still shows the error boundary for the knob change. The shell and accessibility report should continue to identify the fault that actually prevents rendering.
- evidence: read
- severity: medium
- size: line
- cause: action faults can replace blocking faults
- confidence: sure

## Nested scrollbars show the start of the track beside scrolled content
- where: packages/forge/src/shell/captureScroll.ts:185 (keepScroll)
- scenario: Scroll a nested panel with a visible native scrollbar halfway down and capture it. The content is translated to match the live offset, but the cloned panel is still at scrollTop zero, so its thumb paints at the top of the track instead of halfway down.
- evidence: read
- severity: medium
- size: design
- cause: content offset retained independently of scrollbar state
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

<!-- done: 14 findings, files read: 21 -->
