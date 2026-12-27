## Capture drops imported CSS guarded by a supports declaration
- where: packages/forge/src/shell/captureLive.ts:77 (importedCss)
- scenario: A story stylesheet uses `@import url("grid.css") supports(display: grid)`. The import applies in Chromium, but the capture emits `@supports display: grid{…}`, whose declaration condition lacks the required parentheses. Styles from the imported sheet disappear in the picture.
- evidence: read
- severity: medium
- size: line
- cause: import supports syntax reused as a grouping condition
- confidence: sure

## Capture scroll emulation moves sticky content out of place
- where: packages/forge/src/shell/captureLive.ts:214 (keepScroll)
- scenario: Scroll a story's overflow panel down while its direct sticky heading remains pinned at the top. The captured panel starts at scrollTop zero and the heading receives the same negative translation as ordinary content, so it moves above the clip instead of staying pinned.
- evidence: read
- severity: medium
- size: function
- cause: uniform translation assumes every child scrolls with content
- confidence: sure

## Shadow capture loses the live backdrop of modal dialogs
- where: packages/forge/src/shell/captureShadow.ts:15 (PSEUDOS)
- scenario: A story opens an HTML dialog inside a shadow root with showModal() and a dimming ::backdrop. The cloned dialog carries its open attribute but loses top-layer membership, and the capture never copies or recreates its backdrop. The picture loses the scrim and can place the dialog behind other content.
- evidence: read
- severity: medium
- size: design
- cause: top-layer state absent from the clone
- confidence: sure

## Flattening restores inline styles that lost in the live cascade
- where: packages/forge/src/shell/captureShadow.ts:67 (restate)
- scenario: Inside a shadow root with a black parent, a child has inline `color:red` and a shadow stylesheet sets the child's color to black with `!important`. The computed black matches the inherited baseline and is omitted, while the cloned inline red survives the non-motion cleanup. The child captures in red.
- evidence: read
- severity: medium
- size: function
- cause: original inline declarations survive a computed-style delta
- confidence: sure

## Shell config accepts a global name that crashes the prefs schema
- where: packages/forge/src/shell/checkShellConfig.ts:8 (checkShellConfig)
- scenario: Declare an unnamed global with `globals: { '': { label: 'Theme', default: 'light', options: [{ value: 'light', label: 'Light' }] } }`. Shell validation accepts it. When `withGlobals` builds the trial's pin group from that key, Labkit rejects the empty path segment. The shell config should reject the declaration before trial setup.
- evidence: read
- severity: medium
- size: line
- cause: empty pin segment passes validation
- confidence: sure

## Capturing a density-selected image changes its intrinsic size
- where: packages/forge/src/shell/captureLive.ts:169 (keepImage)
- scenario: A story shows an unsized image chosen from a 1x/2x srcset on a 2x screen. If the chosen 2x source is already a data URL, the capture reuses its full-resolution data as plain src and removes srcset. The image loses its 2x density and lays out at twice the live intrinsic width and height.
- evidence: read
- severity: medium
- size: function
- cause: source density discarded when replacing responsive markup
- confidence: sure

## Capture stretches canvas pixels that the story letterboxes
- where: packages/forge/src/shell/captureLive.ts:152 (keepCanvas)
- scenario: A story displays a square canvas bitmap in a 320 by 180 CSS box with object-fit: contain. The live canvas displays a centered square. Its picture paints the pixels as a 100% by 100% background layer and stretches the square across the wide box.
- evidence: read
- severity: medium
- size: function
- cause: canvas bitmap background ignores replaced-element fitting
- confidence: sure

## Queued buttons can run after the frame's first render faults
- where: packages/forge/src/shell/frameLink.ts:342 (useFrameLink init)
- scenario: Press a configuration action while an isolated story is loading. Its first render throws in the story boundary after initialization. The shell sends the action immediately after init and has already removed it from the queue by the time the render fault arrives. The initialized frame still runs the action, which can change the trial's config or perform another side effect even though pre-render faults are supposed to drop these presses.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/FrameView.tsx
- size: design
- cause: presses released on init before fault outcome is known
- confidence: sure

## Document story initializers can throw before the story fault boundary mounts
- where: packages/forge/src/shell/documentInstrument.tsx:40 (documentInstrument)
- scenario: Open a trial for an already loaded document story whose initializer throws for its opening config. Labkit calls the instrument initializer synchronously while adding or swapping the trial, so the exception escapes the operation and the trial's story fault never renders. Opening through the pending instrument instead reaches StoryTrial's guarded seed, which displays the fault.
- evidence: read
- severity: medium
- size: design
- cause: eager initializer bypasses render-time fault handling
- confidence: sure

## Document styles can change the captured direction of shadow text
- where: packages/forge/src/shell/captureBaseline.ts:9 (FLAT_CSS)
- scenario: A shadow root renders a span with class `label` and ordinary inherited LTR direction. The document has an outside `.label { direction: rtl }` rule. After capture removes the shadow boundary, that rule reaches the copied span. Its LTR direction matched the baseline and was omitted, and the `all` shorthand does not reset direction, so mixed-direction text can reorder or align differently.
- evidence: read
- severity: medium
- size: line
- cause: isolation shorthand excludes direction and unicode-bidi
- confidence: sure

## An isolated comparison can write its derived state back into the trial
- where: packages/forge/src/shell/frameLink.ts:218 (receive)
- scenario: Open an Args comparison of an isolated story whose component calls setState from an effect when an argument changes. The comparison mounts with its own argument value, and the outgoing state message is written through the original trial's setState. The trial's state should continue to describe its own argument value while the comparison shows the alternate one.
- evidence: read
- severity: medium
- size: design
- cause: comparison state messages share the source trial writer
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
