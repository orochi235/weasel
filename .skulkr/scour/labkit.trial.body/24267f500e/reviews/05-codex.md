## Floating settings can extend past the viewport on a narrow screen
- where: packages/labkit/src/trial/Trial.less:185 (.lk-float-sidebar__body)
- scenario: Open a floating settings panel in a lab on a viewport narrower than 300 CSS pixels, such as a phone at increased browser zoom. The fixed 300px content width plus borders exceeds the available width. Popover placement can shift the panel but cannot make it fit, leaving controls near an edge clipped. The settings panel should fit the available width.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/FloatSidebar.tsx if the overlay boundary needs to supply the available width
- size: line
- cause: fixed panel width without a boundary cap
- confidence: sure

## Tearing out the last floating section drops keyboard focus
- where: packages/labkit/src/trial/FloatSidebar.tsx:47 (FloatSidebar)
- scenario: Open a floating sidebar with one detachable section and activate its Undock button by keyboard. The trial removes the floating toggle as soon as it has no remaining sections, unmounting both the focused dialog contents and the button the popover would restore focus to. The layout effect only handles a dialog that stays mounted, so focus falls back to the page instead of following the section or returning to a surviving trial control.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialContributions.ts, packages/labkit/src/trial/TrialChrome.tsx
- size: function
- cause: focus restoration depends on a trigger removed in the same update
- confidence: likely

## Changing the id of a mounted Trial reuses the previous trial's runtime state
- where: packages/labkit/src/trial/Trial.tsx:57 (Trial)
- scenario: A host using the exported Trial component as a single preview switches its id between two existing records of the same instrument, with no external annotation storage. TrialRuntime stays at the same React position and retains its mount object, so an instrument using the documented perTrial helper receives the value made for the first record when it renders the second. The new record should get its own runtime mount.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: runtime identity is independent of the trial id
- confidence: sure

## Enabled trial actions in the Trial story produce no result
- where: packages/labkit/src/trial/Trial.stories.tsx:40 (Harness)
- scenario: Open the Default story and click Clone trial or Save snapshot. TrialChrome renders the enabled built-ins and calls the supplied commands, but both commands are no-ops, so neither a clone nor a saved snapshot appears. The rendered controls should carry out their advertised actions or be omitted from the story.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enabled chrome is wired to inert commands
- confidence: sure

## Missing-trial diagnostics can clip the name they are meant to identify
- where: packages/labkit/src/trial/Trial.less:112 (.lk-trial--unknown)
- scenario: Open a saved layout whose removed instrument had a long unbroken name, such as a namespaced demo identifier, in a narrow tile. The message span preserves the unbroken name, and the trial clips overflow, hiding part of the name without an alternate way to read it. The diagnostic should wrap or otherwise expose the complete name.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/MissingTrial.tsx if the complete diagnostic is exposed through markup
- size: line
- cause: unbroken diagnostic text inside a clipped tile
- confidence: sure

## Files read

packages/labkit/src/trial/FloatSidebar.tsx
packages/labkit/src/trial/LoupeDropper.tsx
packages/labkit/src/trial/MissingTrial.tsx
packages/labkit/src/trial/Trial.less
packages/labkit/src/trial/Trial.stories.tsx
packages/labkit/src/trial/Trial.tsx
packages/labkit/src/trial/TrialBody.tsx

<!-- done: 5 findings, files read: 7 -->
