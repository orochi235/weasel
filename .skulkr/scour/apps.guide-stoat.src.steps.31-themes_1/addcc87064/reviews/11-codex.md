## Cancelling a stencil carry leaves an untracked pointer session alive after unmount
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:112 (StencilPalette)
- scenario: Hold a stencil, press Escape, then unmount Stoat while still holding the pointer. The carry removes itself from the tracked set before opening a replacement session. The replacement keeps document listeners and the detached row alive and can still install a window click suppressor when the pointer comes up. Unmount should release both sessions and leave the replacement UI's input alone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: untracked cancellation session
- confidence: sure

## The stencil grid exposes vertical rows but only provides horizontal navigation
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:124 (StencilPalette)
- scenario: A screen reader navigating the Stencils grid encounters three rows with one cell each. Down from the first row does not move focus because the palette only handles Left and Right. The accessibility grid should expose one row with three cells so its coordinates match its horizontal navigation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one ARIA row per horizontal item
- confidence: sure

## A second finger's drag can swallow the first finger's stencil tap
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:105 (StencilPalette)
- scenario: Hold the primary touch on Note without moving. Drag Risk with a second finger and release it, then release Note within 500 ms. The secondary touch can release without producing a click. The window-wide suppressor stays armed and eats the primary tap's click, since that tap's pointerdown already happened. Note should still insert.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression shared across pointers
- confidence: likely

## The sidebar falls outside narrow guide frames
- where: apps/guide-stoat/src/steps/31-themes/Stoat.css:77 (.stoat-body)
- scenario: Open the themes step in a 700 px frame. The 560 px canvas and the sidebar with its 240 px minimum stay on the same flex row. The sidebar extends beyond the frame even at its minimum setting. The preceding kit step stacks the panels below the workspace at narrow widths so both remain reachable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/Stoat.tsx, apps/guide-stoat/src/steps/31-themes/Panels.tsx
- size: design
- cause: missing narrow-frame layout
- confidence: sure

## Record and Replay buttons discard their pressed state
- where: apps/guide-stoat/src/steps/31-themes/ActionButton.tsx:45 (ActionButton)
- scenario: Start recording or replaying in the replay guide, which imports this button. The actions in recording.ts report active while running, and the wrapper reads that state, but only passes the disabled state to the kit button. The button never displays or exposes its active state via aria-pressed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: omitted active prop
- confidence: sure

## The stencil palette's arrow directions reverse in a right-to-left host
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:67 (StencilPalette)
- scenario: Embed Stoat under dir="rtl". Flex lays out Note at the right, Step to its left, and Risk farther left. Right from Note moves to Step on its left, while Left cannot advance. rowKey supports the computed direction, which the palette leaves at its LTR default.
- evidence: read
- severity: low
- fix:
- size: line
- cause: direction omitted from roving key options
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/ActionButton.tsx
apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx
apps/guide-stoat/src/steps/31-themes/CommandDialogs.tsx
apps/guide-stoat/src/steps/31-themes/Panels.tsx
apps/guide-stoat/src/steps/31-themes/Preferences.tsx
apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
apps/guide-stoat/src/steps/31-themes/Stoat.css
apps/guide-stoat/src/steps/31-themes/Stoat.fixture.tsx

<!-- done: 6 findings, files read: 8 -->
