## Nested scroll offsets leave inline elements behind
- where: packages/forge/src/shell/captureLive.ts:211 (keepScroll)
- scenario: Scroll a nested overflow box whose text lines use spans or anchors as direct children. Capture moves bare text using relative positioning, but CSS translate has no effect on the non-replaced inline spans or anchors, so the styled text paints at its unscrolled position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: translate applied to non-transformable boxes
- confidence: sure

## Nested scrolling leaves content grouped by a boxless wrapper behind
- where: packages/forge/src/shell/captureLive.ts:211 (keepScroll)
- scenario: A nested scroller has a direct display: contents wrapper grouping its rows. Live scrolling moves the rows, but capture applies translate to the wrapper, which generates no box, and never shifts the rows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll adjustment stops at boxless wrappers
- confidence: sure

## Capture re-evaluates media rules from styles embedded in the story
- where: packages/forge/src/shell/captureShadow.ts:50 (copyElement)
- scenario: A React story renders a style element with a max-width rule. The workshop viewport is too wide for the rule, but the exported image is narrow enough. The collected stylesheet correctly omits the inactive rule, then the unflattened story clone includes the original style element and activates the rule in the SVG.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: raw styles copied alongside normalized styles
- confidence: sure

## The baseline probe can change the layout and styles it samples
- where: packages/forge/src/shell/captureBaseline.ts:42 (createBaselines)
- scenario: A workshop has a stylesheet that targets head + body via an element position rule such as body:nth-child(2) to set its font or layout. Prepending the probe before head makes body the third child while capture reads computed styles. The resulting SVG mixes measurements taken before insertion with styles sampled after that rule stopped matching.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyMarks.ts, packages/forge/src/shell/captureShadow.ts
- size: design
- cause: measurement fixture changes live selector matching
- confidence: sure

## The shadow reset leaves document direction rules active
- where: packages/forge/src/shell/captureBaseline.ts:9 (FLAT_CSS)
- scenario: An RTL story hosts a shadow component with a div that inherits RTL. A workshop rule such as .story div { direction: ltr } cannot reach that div live but can reach its flattened copy. The baseline comparison omits its inherited direction and all: revert excludes direction, so the exported div lays out left to right.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: direction and unicode-bidi excluded from the all shorthand
- confidence: sure

## Scroll inside a textarea returns to the top in an export
- where: packages/forge/src/shell/captureLive.ts:25 (keepLive)
- scenario: Scroll a multiline textarea to the last lines and export. The textarea gets the right value but shows the beginning. The internal text viewport is omitted by cloning, and keepScroll only moves copied child nodes, which keepLive then replaces with the value.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts
- size: design
- cause: form text viewport offset omitted
- confidence: sure

## Canvas capture stretches pixels that object-fit letterboxes live
- where: packages/forge/src/shell/captureLive.ts:155 (keepCanvas)
- scenario: A square canvas has a wide CSS box and object-fit: contain. The browser centers the square drawing in the box, but the export fills the whole content box with the bitmap. The original object-fit rule cannot apply to a CSS background.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bitmap background ignores replaced-element fit and positioning
- confidence: sure

## Shadow capture can hide an element that is visible live
- where: packages/forge/src/shell/captureShadow.ts:71 (restate)
- scenario: An open shadow root renders a div with hidden set and a local rule that sets display: block while it fades in. When captured in that state, display: block equals the bare div baseline, so restate omits it. The clone retains hidden and loses the shadow rule that overrides it, so the div disappears.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureBaseline.ts
- size: design
- cause: tag-only baseline misses attribute-dependent UA defaults
- confidence: sure

## Shadow capture drops first-line and first-letter styling
- where: packages/forge/src/shell/captureShadow.ts:15 (PSEUDOS)
- scenario: A shadow component renders an article paragraph with p::first-letter styled as a drop cap. Flattening removes the shadow sheet and restores only before, after and marker rules, so the export loses the drop cap and can reflow the text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: visible pseudo-elements omitted from flattening
- confidence: sure

## Responsive data-URL images can double their intrinsic size in the export
- where: packages/forge/src/shell/captureLive.ts:167 (keepImage)
- scenario: A story selects a 200px-wide embedded PNG as the 2x srcset candidate for an unsized image. It occupies 100 CSS pixels live. Capture copies the PNG URL directly and removes srcset, so the copy uses its 200px intrinsic width at the default density.
- evidence: read
- severity: low
- fix:
- size: function
- cause: responsive density descriptor dropped without normalizing embedded pixels
- confidence: sure

## Capturing a sticky header in a nested scroller shifts it offscreen
- where: packages/forge/src/shell/captureLive.ts:211 (keepScroll)
- scenario: Scroll a nested panel with a direct position: sticky; top: 0 header far enough that the header sticks. The real header stays at the top. The capture starts the cloned scroll box at its default offset, then translates the header by the full live scroll amount, clipping it above the box.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: uniform child translation ignores sticky positioning
- confidence: sure

## Breadcrumbs collapse distinct names that differ by meaningful punctuation
- where: packages/forge/src/shell/breadcrumb.ts:10 (restatesTitle)
- scenario: A documentation story titled Languages/C++ has a variant named C#. Both names reduce to c, so the variant is omitted from the breadcrumb and iframe title. The same test also makes the sidebar hoist a lone C# variant under the label C++.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unqualified removal of meaningful punctuation
- confidence: sure

## A loaded story's initializer can throw before its trial can display the fault
- where: packages/forge/src/shell/documentInstrument.tsx:40 (documentInstrument)
- scenario: Open a document story whose initializer throws for its default arguments, leave it after the trial displays the initialization fault, and open it again while its module is cached. Labkit calls the loaded instrument's initialState while creating or swapping the trial, so the error escapes the opening operation before StoryTrial can catch it and display the fault.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eager initialization bypasses the trial's fault handling
- confidence: sure

## Crossing state messages can leave the frame on a different state from the trial
- where: packages/forge/src/shell/frameLink.ts:219 (receive)
- scenario: A story writes state A while the shell sends state B after the user undoes an earlier edit. If the frame processes B after posting A and the shell receives A after sending B, the shell adopts A and records A as already sent. The normal sync effect then skips it, leaving the frame on B until another state change.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/storySession.tsx, packages/forge/src/protocol/messages.ts
- size: design
- cause: inbound state treated as acknowledgement of the latest outbound state
- confidence: sure

## A later HMR update can reload a story that its own update already refreshed
- where: packages/forge/src/shell/followEdits.ts:37 (followEdits)
- scenario: Edit a React component used by story A whose module accepts its own update. The plugin's storiesReaching walks through self-accepting scripts and sends forge:story for A, but Vite can finish the refresh without updating the importers module. Then edit story B so the importers module does update. The stale set still contains A, so followEdits reloads A too and replaces its mounted story or frame, losing component-local state.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/plugin.ts
- size: design
- cause: unversioned stale set spans independently accepted HMR updates
- confidence: likely

## A global can default to a value the toolbar cannot choose
- where: packages/forge/src/shell/checkShellConfig.ts:24 (checkShellConfig)
- scenario: A shell declares a renderer global with one option marked disabled while that renderer is unavailable, uses it as the default, and supplies no follows callback. Validation passes. labGlobals cannot find an enabled fallback and publishes the disabled value to stories anyway, despite the toolbar forbidding the user to choose it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: default validation checks membership without checking for an enabled fallback
- confidence: sure

## Disabled mixed checkboxes look enabled in the export
- where: packages/forge/src/shell/captureLive.ts:112 (mixedStyle)
- scenario: A story shows a disabled, indeterminate checkbox and an enabled, indeterminate checkbox side by side. Their native disabled and enabled marks look different live. Both get the same native capture marker and both are repainted with the same accent-colored background and dash after native appearance is removed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: native mixed appearance simulation omits disabled state
- confidence: sure

## Accessibility audits can wait forever after an iframe navigates away
- where: packages/forge/src/shell/frameLink.ts:289 (openLink)
- scenario: An isolated story demonstrates an ordinary link targeting its own iframe. Follow the link to a document without a Forge entry, then ask the workshop to audit that trial. The old link is still registered and marked rendered. The request goes to the port of the discarded document, with no response or timeout, so the audit stays pending until the view unmounts or reconnects.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/FrameView.tsx
- size: design
- cause: established links lack navigation invalidation or an audit deadline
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

<!-- done: 18 findings, files read: 11 -->
