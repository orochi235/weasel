## Snapshot reset loses to ordinary important story rules
- where: packages/forge/src/shell/captureBaseline.ts:7 (FLAT_CSS)
- scenario: A document rule such as `.demo my-widget { color: red !important }` matches an unstyled baseline stand-in or a flattened host that originally inherited red without needing an inline color delta → author rules can win over the one-attribute reset, including rules that only start matching shadow descendants after flattening. Flattened markup should compute from its recorded declarations and inheritance.
- evidence: read
- severity: medium
- size: design
- cause: reset competes in the same cascade as story rules
- confidence: sure

## Flattening keeps original inline animations running
- where: packages/forge/src/shell/captureShadow.ts:71 (restate)
- scenario: A shadow element has `style="animation: pulse 2s infinite"` and the keyframes are also available in the document → shallow cloning copies the animation declaration, and restate never clears it. The capture can restart motion instead of holding the sampled frame.
- evidence: read
- severity: medium
- size: function
- cause: excluding motion from the computed delta leaves cloned inline motion intact
- confidence: sure

## Responsive images with a selected data URL can choose a different source in the capture
- where: packages/forge/src/shell/captureLive.ts:100 (keepImage)
- scenario: A picture uses a data URL source selected by a viewport media query, with a different fallback img → capture returns early because currentSrc is a data URL and retains the source list. The SVG image can evaluate the query against its own dimensions and choose the fallback. The capture should pin the live selection.
- evidence: read
- severity: medium
- size: function
- cause: data URL fast path skips source selection cleanup
- confidence: sure

## An image in a picture can shift shadow hosts onto unrelated clone nodes
- where: packages/forge/src/shell/captureShadow.ts:31 (flattenShadows)
- scenario: A story contains a picture with a decoded same-origin image and a source element, followed by a custom element with an open shadow root. captureHost calls keepImages first, which removes the copied source. The original and copy wildcard lists now differ by one, so the host is skipped or its shadow content replaces an unrelated element. A single select with selectedIndex set to -1 shifts the lists in the opposite direction when keepFormState prepends an option.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: design
- cause: positional pairing after descendant insertions and removals
- confidence: sure

## Flattened shadow canvases lose the bitmap background
- where: packages/forge/src/shell/captureLive.ts:85 (keepCanvas)
- scenario: A shadow root contains a canvas displaying a drawing. restate marks the canvas for the important reset, and keepCanvas writes the bitmap and its placement as normal inline declarations. The reset overrides those declarations and the serialized canvas has no painted bitmap.
- evidence: read
- severity: medium
- size: function
- cause: bitmap declarations lack priority over the flattening reset
- confidence: sure

## A mixed native checkbox becomes an ordinary checkbox inside a flattened shadow
- where: packages/forge/src/shell/captureLive.ts:67 (LIVE_STATE_CSS)
- scenario: A native checkbox in an open shadow root is indeterminate. keepChecked records the marker, but the important flat reset beats the normal stand-in rules for appearance and background. The saved picture shows the regular checkbox appearance instead of its mixed mark.
- evidence: read
- severity: medium
- size: function
- cause: mixed-state rules lose to the flattening reset
- confidence: sure

## Auditing a story whose first render throws waits indefinitely
- where: packages/forge/src/shell/frameLink.ts:202 (receive)
- scenario: A story imports successfully but throws on its initial render, and the user runs the trial's accessibility audit. The ready handler already cleared the startup timer. The render-fault branch leaves queued audits unsettled and future audit calls queue behind hasRendered. The user should get a failure for the current render, with later audits able to run after a successful retry.
- evidence: read
- severity: medium
- size: function
- cause: render fault leaves the pre-render audit queue waiting
- confidence: sure

## A frame that starts late renders successfully but can never be audited
- where: packages/forge/src/shell/frameLink.ts:148 (receive)
- scenario: A slow frame takes over ten seconds to import its story. The timeout sets broken and shows a fault. When ready and rendered arrive afterward, the story becomes visible, but audit still returns the old startup failure because broken is never cleared.
- evidence: read
- severity: medium
- size: line
- cause: successful handshake does not clear the startup audit failure
- confidence: sure

## Handing off a frame drops its visible fault and leaves startup faults tied to the old view
- where: packages/forge/src/shell/frameLink.ts:297 (adopt)
- scenario: A trial is handed to a replacement view while its frame is still starting or its first render has failed. The replacement gets only the render flag. An already displayed fault is lost, and a subsequent startup timeout still calls the old view's setter captured by openLink. The replacement can stay blank with its pending iframe hidden instead of showing the fault.
- evidence: read
- severity: medium
- size: design
- cause: fault state and asynchronous fault delivery are owned by the initial view
- confidence: sure

## Breadcrumb folding can hide the name of a different story
- where: packages/forge/src/shell/breadcrumb.ts:13 (restatesTitle)
- scenario: A story titled C++ has a story named C. Both reduce to c, so the breadcrumb drops C and displays only C++. The separate names convey different subjects and should both be shown.
- evidence: read
- severity: low
- size: function
- cause: title comparison drops meaningful punctuation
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

<!-- done: 10 findings, files read: 11 -->
