## A responsive picture or cleared select can break capture of a following shadow host
- where: packages/forge/src/shell/captureShadow.ts:31 (flattenShadows)
- scenario: An ordinary decoded responsive picture precedes an open shadow host in the story. keepImages removes the copy's source elements before flattenShadows pairs the trees by position. The host gets paired with a later element or undefined, so its shadow content goes into the wrong element or is skipped. A single select with selectedIndex set to -1 similarly shifts the copy's offsets by inserting a blank option.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts, packages/forge/src/shell/captureLive.ts
- size: function
- cause: positional pairing after structural mutations
- confidence: sure

## Responsive sources can override embedded image pixels inside a shadow root
- where: packages/forge/src/shell/captureLive.ts:118 (keepImage)
- scenario: A shadow component renders a picture with a same-origin source and an img fallback. flatNode calls keepLive on the img before appending it to its cloned picture. keepImage embeds the chosen pixels but sees no parent, so the picture retains the source and can select its external URL over the embedded pixels when the capture is drawn as an image.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts
- size: function
- cause: responsive-source cleanup before attachment
- confidence: sure

## An already embedded responsive image can be reselected during capture
- where: packages/forge/src/shell/captureLive.ts:101 (keepImage)
- scenario: A responsive img selects a data URL candidate from srcset on the live page. keepImage returns early, leaving both candidate selection and the fallback src in the copy. The SVG capture has its own viewport, so a sizes or picture media condition can select a different candidate there.
- evidence: read
- severity: medium
- size: function
- cause: decoded data URL bypasses responsive-source cleanup
- confidence: sure

## Flattening a shadow checkbox loses its native mixed indicator
- where: packages/forge/src/shell/captureLive.ts:67 (LIVE_STATE_CSS)
- scenario: A shadow component displays a native tri-state checkbox with indeterminate set. keepChecked marks the copy, but the mixed indicator rule has normal priority and the same copy receives FLAT_CSS's important reset. The serialized checkbox has no indeterminate property and is drawn without the mixed indicator.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts
- size: function
- cause: mixed-state fallback loses to flattening reset
- confidence: sure

## A canvas snapshot drops the story's background image
- where: packages/forge/src/shell/captureLive.ts:85 (keepCanvas)
- scenario: A story draws sparse strokes onto a transparent canvas styled with a checkerboard background so alpha is visible. The capture replaces the checkerboard layer with the canvas bitmap and its transparent pixels show through to the page. On the flattened shadow path, a computed background-image written as important is replaced by the same assignment.
- evidence: read
- severity: medium
- size: function
- cause: bitmap uses the existing background layer
- confidence: sure

## Document rules can override the styles of flattened shadow content
- where: packages/forge/src/shell/captureBaseline.ts:8 (FLAT_CSS)
- scenario: A workshop stylesheet uses .fg-story button { text-transform: uppercase !important } for its light DOM. A button in a shadow component uses the default text-transform. The diff omits that default, and the workshop selector outranks the flattening reset once the button sits inside the serialized light DOM. The capture uppercases text that was lowercase live.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts
- size: design
- cause: attribute reset competes with author selectors
- confidence: sure

## Independent CSS transforms lose their authored origin in flattened captures
- where: packages/forge/src/shell/captureBaseline.ts:81 (differing)
- scenario: A shadow component styles a child with rotate: 30deg and transform-origin: top left. The transform shorthand computes to none, so differing drops transform-origin while preserving rotate. The serialized child rotates around its default center.
- evidence: read
- severity: medium
- size: line
- cause: transform-origin depends on individual transform properties too
- confidence: sure

## Shadow list markers lose their authored content and styling
- where: packages/forge/src/shell/captureShadow.ts:76 (restate)
- scenario: A shadow component draws its list bullets with li::marker { content: "→ "; color: red }. Flattening removes the scoped stylesheet and only restates ::before and ::after, so the capture draws default bullets.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/captureBaseline.ts
- size: function
- cause: visible marker pseudo-element omitted
- confidence: sure

## The indeterminate selector rewrite changes quoted CSS content
- where: packages/forge/src/shell/captureLive.ts:64 (liveCss)
- scenario: A story teaching CSS generates the literal label ":indeterminate" with ::before { content: ":indeterminate" }. The capture displays ":is(:indeterminate, [data-fg-indeterminate])" because the rewrite also changes strings.
- evidence: read
- severity: low
- size: function
- cause: CSS replacement ignores token context
- confidence: sure

## Breadcrumbs discard different names in scripts that use combining marks
- where: packages/forge/src/shell/breadcrumb.ts:10 (restatesTitle)
- scenario: A story named “दिन” under a component titled “दान” loses its own name in the breadcrumb, and in a lone story row. Both Hindi words reduce to the same consonants after their vowel marks are discarded.
- evidence: read
- severity: medium
- size: line
- cause: comparison strips meaningful Unicode marks
- confidence: sure

## Dotted global names produce pins that cannot update the named global
- where: packages/forge/src/shell/checkShellConfig.ts:6 (checkShellConfig)
- scenario: A shell declares a global called “color.mode”. The toolbar and effectiveGlobals look up the literal key, but a trial's pin is addressed as $globals.color.mode. Labkit splits that path at dots, so selecting the pin cannot update the literal “color.mode” slot. The config is accepted even though that global cannot be pinned through its generated control.
- evidence: read
- severity: medium
- size: line
- cause: global names may contain the config path separator
- confidence: sure

## Duplicate global option values make a toolbar choice ambiguous
- where: packages/forge/src/shell/checkShellConfig.ts:8 (checkShellConfig)
- scenario: A shell declares “Compact” and “Comfortable” options and accidentally gives both the value “compact”. Both pass validation and become select options with the same key. Selecting either stores the same value and the UI cannot represent separate choices.
- evidence: read
- severity: low
- size: line
- cause: option values are not checked for uniqueness
- confidence: sure

## Hot-update listeners keep calling a workshop after it unmounts
- where: packages/forge/src/shell/followEdits.ts:26 (followEdits)
- scenario: A dev shell uses the exported mountWorkshop and followEdits helpers, unmounts the workshop, then mounts another one in the same module. The original HMR listeners still hold the first workshop, and the next forge:index calls render on its unmounted root. Repeated mounts accumulate listeners.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/entries.ts
- size: design
- cause: registrations have no teardown API
- confidence: sure

## An initial render fault can leave an accessibility audit pending indefinitely
- where: packages/forge/src/shell/frameLink.ts:208 (receive)
- scenario: An isolated story's applyGlobals throws for the selected theme during init. The frame sends a render fault before it can schedule rendered. The startup timer was cleared at ready, and the automatically requested audit stays queued. With the theme unchanged, the panel remains at Checking… and its promise never settles even though the frame has reported a fault.
- evidence: read
- severity: medium
- size: function
- cause: first-render fault leaves queued audits waiting without a deadline
- confidence: sure

## A frame that starts after the handshake timeout stays unauditable
- where: packages/forge/src/shell/frameLink.ts:224 (openLink)
- scenario: A slow isolated story finishes its module load just after the ten-second handshake timeout. The link treats the timeout as a permanent audit failure, then accepts ready, clears the displayed fault, and successfully renders the story. Every subsequent Re-check resolves with the earlier startup timeout because broken is never cleared and the failed audit remains in the registry.
- evidence: read
- severity: medium
- size: function
- cause: successful handshake does not reset the timeout's audit state
- confidence: sure

## Annotation exports can show a blank WebGL canvas that is visibly drawn live
- where: packages/forge/src/shell/captureLive.ts:81 (keepCanvas)
- scenario: Export an annotated capture of the on-demand WebGL canvas in packages/labkit/src/loupe/lens/LensOverlay.stories.tsx after its last draw has composited. The story deliberately uses a non-preserved drawing buffer and gives its canvas source a redraw path. keepCanvas reads toDataURL directly, so it captures the cleared buffer instead of the visible frame.
- evidence: read
- severity: medium
- size: design
- cause: capture reads outside the lifetime of a non-preserved drawing buffer
- confidence: sure

## Document instruments replace an explicit undefined initial state with null
- where: packages/forge/src/shell/documentInstrument.tsx:39 (documentInstrument)
- scenario: A typed story uses undefined as its initial state and null as a distinct state, such as an explicitly cleared value. Opening a trial from the loaded document instrument seeds null. Labkit passes the instrument's return value through, so the story starts cleared instead of uninitialized.
- evidence: read
- severity: low
- size: line
- cause: nullish fallback conflates an absent initializer with its return value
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

<!-- done: 17 findings, files read: 11 -->
