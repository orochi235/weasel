## Nested scrollers lose their offset through display-contents wrappers
- where: packages/forge/src/shell/captureLive.ts:212 (keepScroll)
- scenario: Scroll an overflow panel whose rows sit under a direct child with display: contents. The live scroller offsets the rows, but the capture applies translate to the wrapper only. The wrapper generates no box, so its rows paint at the unscrolled position in the picture.
- evidence: read
- severity: medium
- size: function
- cause: assumes every element child generates a transformable box
- confidence: sure

## Shadow isolation leaves document direction rules active
- where: packages/forge/src/shell/captureBaseline.ts:9 (FLAT_CSS)
- scenario: A document rule such as .inside { direction: rtl } cannot reach a div with that class inside a shadow root that inherits ltr. On export the document rule reaches the flattened div. The reset uses all, which excludes direction and unicode-bidi, and the baseline can compute the same inherited direction as the source, causing differing to omit it and leaving the exported text or layout reversed.
- evidence: read
- severity: medium
- size: line
- cause: CSS all excludes bidi properties
- confidence: sure


## Capture redraws sticky children at the unscrolled layout position
- where: packages/forge/src/shell/captureLive.ts:211 (keepScroll)
- scenario: Scroll a panel with a direct position: sticky header at top: 0. Its live box sticks at the top of the panel. The copied panel starts at scrollTop zero, then the export translates the header by the full negative scroll offset, so the header scrolls out of the captured panel.
- evidence: read
- severity: medium
- size: function
- cause: assumes scroll offsets move sticky and ordinary boxes identically
- confidence: sure

## Light-DOM style elements bypass capture media normalization
- where: packages/forge/src/shell/captureShadow.ts:49 (copyElement)
- scenario: A story renders a style element in ordinary light DOM. The traversal clones the element as well as serializing its stylesheet in the document sheet pass. Media rewriting then applies only to the serialized copy, allowing the cloned original to apply rules based on the export viewport.
- evidence: read
- severity: medium
- size: line
- cause: document stylesheets also copied as DOM
- confidence: sure

## Audits can report the error boundary as the story after a render failure
- where: packages/forge/src/shell/frameLink.ts:41 (auditFault)
- scenario: Render a story, then change a knob to a value that makes its React render throw. After the render fault arrives, request an accessibility audit. The link treats the frame as auditable because it rendered once, and the frame audits the wrapper containing the error fallback. The audit can report success even though the selected story failed to render.
- evidence: read
- severity: medium
- size: line
- cause: historical render success overrides current render failure
- confidence: sure

## Action presses made after a terminal startup fault survive into a later frame
- where: packages/forge/src/shell/frameLink.ts:82 (setStatus)
- scenario: An already described story goes out of view and returns, and the replacement frame faults on import before init. Press its still-available config action after the fault. FrameView queues the press because the link has sent no init, and the one-time queue clear has already run. Scroll away and back after the import recovers. The fresh link replays the press in init even though the failed frame should have dropped it.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/FrameView.tsx
- size: function
- cause: press acceptance ignores terminal link status
- confidence: likely

## Rapid edits can reload a story with the preceding importer generation
- where: packages/forge/src/shell/followEdits.ts:44 (followEdits.importers)
- scenario: Edit story A, then edit story B while Vite is still fetching the first importers update. If the second forge:story notification arrives before the first accept callback, the first callback reloads both files using its importer map and clears both. The next callback installs the newer map without asking the already mounted B to reload, leaving B on its old import.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/plugin.ts, packages/forge/src/vite/entries.ts
- size: design
- cause: story notifications and asynchronous importer updates lack a shared revision
- confidence: likely

## Capture restarts light-DOM CSS animations
- where: packages/forge/src/shell/captureShadow.ts:37 (copyElement)
- scenario: Export an ordinary story midway through a CSS keyframe animation, such as a spinner or fade. The capture clones its elements and reapplies the animation in a fresh document, so the resulting image paints a new animation's frame instead of the source's current frame. The computed-style path that strips motion and holds the current values only runs for shadow content.
- evidence: read
- severity: medium
- size: design
- cause: animation state is restated only at shadow boundaries
- confidence: sure

## A breadcrumb can hide a story name that differs in meaningful punctuation
- where: packages/forge/src/shell/breadcrumb.ts:13 (restatesTitle)
- scenario: A syntax-highlighting workshop has a component title Languages/C++ and a story named C#. Both labels reduce to c. The breadcrumb displays Languages > C++ and drops the story name, even though it identifies a different language.
- evidence: read
- severity: low
- size: function
- cause: normalization erases all punctuation and symbols
- confidence: sure

## A custom App mode is interpreted as the lab mode in the loupe
- where: packages/forge/src/shell/checkShellConfig.ts:20 (checkShellConfig)
- scenario: Declare a theme global with no follows callback, a real option named app, and loupe.modeGlobal set to that theme. The normal global resolver keeps app as the story's palette. The loupe's shownMode treats the same value as a sentinel and passes the lab's light or dark mode to opposite instead of the custom app palette.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/conditions.ts
- size: line
- cause: loupe interprets a conditional sentinel unconditionally
- confidence: sure

## A scrolled textarea exports its first lines
- where: packages/forge/src/shell/captureLive.ts:25 (keepLive)
- scenario: Scroll a multiline textarea down to the end of its value and capture the story. The copy writes the value as text and has no native scroll offset. Any replacement wrapper made by keepScroll is discarded by this textContent assignment, so the exported textarea shows its first lines.
- evidence: read
- severity: medium
- size: design
- cause: native text control scroll is lost during value serialization
- confidence: sure

## Shadow text inputs lose authored placeholder styling
- where: packages/forge/src/shell/captureShadow.ts:73 (restate)
- scenario: A shadow component styles input::placeholder to give its empty field a contrasting color. Exporting the story drops the shadow stylesheet and restates only the input and the before, after and marker pseudo-elements. The placeholder still appears but with default styling in the export.
- evidence: read
- severity: medium
- size: function
- cause: pseudo-element restatement covers generated content only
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

<!-- done: 12 findings, files read: 11 -->
