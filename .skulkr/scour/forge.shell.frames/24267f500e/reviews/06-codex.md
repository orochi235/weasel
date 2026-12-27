## Canvas captures stretch bitmaps that use object-fit
- where: packages/forge/src/shell/captureLive.ts:142 (keepCanvas)
- scenario: A story puts a square canvas into a wide CSS box with object-fit: contain. The live canvas preserves the bitmap's aspect ratio with space beside it. The capture paints the bitmap as a 100% by 100% background, stretching it across the entire box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: background geometry ignores replaced-element sizing
- confidence: sure

## Scrolled captures shift fixed-position descendants that stay put in the live story
- where: packages/forge/src/shell/captureLive.ts:198 (keepScroll)
- scenario: A story places a viewport-fixed control directly inside an overflow panel with no fixed-position containing block. Scrolling the panel leaves the live control fixed. The capture applies the panel's scroll delta to the control's translate and moves it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll offsets are applied without checking the positioned containing block
- confidence: sure

## Scrolled textareas capture the beginning of their text
- where: packages/forge/src/shell/captureLive.ts:25 (keepLive)
- scenario: A user scrolls a multiline textarea to the bottom and captures the story. The copy serializes the value as textarea text, which starts at the top when read back. Any scroll adjustment of the cloned child nodes is replaced by the value assignment, so the captured lines differ from those on screen.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts
- size: function
- cause: native text viewport state is reduced to the control's value
- confidence: sure

## Captures omit the visible frame of a playing or paused video
- where: packages/forge/src/shell/captureLive.ts:22 (keepLive)
- scenario: A story displays a paused video after the user seeks past the beginning. The clone carries the video markup without its decoded frame or playback position. The SVG image also cannot load an external video URL, so it cannot show the frame the user captured.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live-state dispatch has no video handling
- confidence: sure

## Animated images are captured from their starting frame
- where: packages/forge/src/shell/captureLive.ts:164 (keepImage)
- scenario: A story displays an animated GIF and the user captures it while a later frame is visible. For a same-origin URL, drawing the image element to canvas uses the image's default or first frame. For a data URL the original animated resource is copied, which likewise carries no elapsed position from the source element.
- evidence: read
- severity: low
- fix:
- size: design
- cause: image conversion has no live animation position
- confidence: sure

## Flattening a shadow tree can bring back an overridden inline style
- where: packages/forge/src/shell/captureShadow.ts:68 (restate)
- scenario: Inside an open shadow root, a span has inline color:red, overridden by a shadow rule setting color:inherit !important under a black parent. Its live color equals the black baseline, so differing emits no color declaration. The capture keeps the cloned inline color:red and drops the shadow rule. The span becomes red.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: baseline comparison assumes a blank element but the clone still has inline declarations
- confidence: sure

## A single trial update can leave the shell and frame holding different story state
- where: packages/forge/src/shell/frameLink.ts:108 (sendInputs)
- scenario: Restoring a trial changes both a story's config and its state. The story has a layout effect that calls setState when a config field changes. The frame commits the config message with the previous state and sends the effect's state back to the shell. It then commits the separate state message with the restored state. When the earlier write arrives, the shell stores that write and marks it as the state already held by the frame at line 219. This suppresses synchronization even though the actual frame holds the restored state.
- evidence: read
- severity: medium
- fix: packages/forge/src/protocol/messages.ts, packages/forge/src/frame/FrameController.tsx, packages/forge/src/frame/storySession.tsx
- size: design
- cause: updates from one shell snapshot commit separately and frame writes have no input revision
- confidence: sure

## A pre-render fault only drops the action presses that were already queued
- where: packages/forge/src/shell/frameLink.ts:82 (setStatus)
- scenario: A described iframe trial leaves the viewport and returns. Its new frame faults during import after a transient asset load failure. Pressing one of the still-described action buttons appends a new entry because the link has no sent init. Leaving and returning again can start a working frame in the same view, whose init flushes the press made against the failed frame.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/FrameView.tsx
- size: function
- cause: pre-render failure empties the queue once without preventing subsequent enqueue
- confidence: likely

## Breadcrumbs hide story names that differ from the title by meaningful symbols
- where: packages/forge/src/shell/breadcrumb.ts:13 (restatesTitle)
- scenario: A documentation component titled Languages/C has a story named C++. Both names reduce to c, so the breadcrumb labels this trial Languages > C and omits the name that identifies its content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: punctuation removal treats meaningful symbols as word separators
- confidence: sure

## Inline story styles can override the capture's resolved media queries
- where: packages/forge/src/shell/captureShadow.ts:50 (copyElement)
- scenario: A story renders a style element with an @media (max-width: 600px) rule. The workshop viewport is 1200px and a story capture is 400px wide. The stylesheet pass drops the rule based on the workshop viewport, but copyElement copies the original style element under the story. It can apply the same rule in the 400px SVG image and change the picture.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: document styles are copied both as resolved rules and as raw markup
- confidence: sure

## Capturing an animated light-DOM element restarts its animation
- where: packages/forge/src/shell/captureShadow.ts:37 (copyElement)
- scenario: A story pauses a stylesheet-driven progress animation halfway through using the Web Animations API. Capturing it clones the light-DOM element and its styling but carries over neither the paused animation nor the sampled values. The picture gets a fresh animation at the start instead of the paused halfway position.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureLive.ts
- size: design
- cause: computed motion state is sampled only across shadow boundaries
- confidence: sure

## Files read

packages/forge/src/shell/breadcrumb.ts
packages/forge/src/shell/captureBaseline.ts
packages/forge/src/shell/captureLive.ts
packages/forge/src/shell/captureShadow.ts
packages/forge/src/shell/checkShellConfig.ts
packages/forge/src/shell/dependencies.ts
packages/forge/src/shell/documentInstrument.tsx
packages/forge/src/shell/followEdits.ts
packages/forge/src/shell/frameActions.ts
packages/forge/src/shell/frameLink.ts
packages/forge/src/shell/framePool.ts

<!-- done: 11 findings, files read: 11 -->
