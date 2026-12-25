## Replacing an instrument under the same name reuses its previous render hook state

- where: packages/labkit/src/trial/Trial.tsx:57 (Trial)
- scenario: A Lab changes its instruments prop from one DOM instrument definition to another with the same name while its trial stays open. The record keeps its id, so TrialRuntime and the InstrumentOutput in trialContent.tsx keep their React identity. The new render function inherits the old function's hook state, and React can throw if the two functions call different numbers of hooks. The replacement should get its own hook lifecycle.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialContent.tsx
- size: function
- cause: render hook identity is independent of instrument identity
- confidence: sure

## Floating settings can extend beyond the viewport on narrow screens

- where: packages/labkit/src/trial/Trial.less:185 (lk-float-sidebar__body)
- scenario: Open a floating settings panel in a lab embedded in a 280 CSS pixel wide viewport, or at a browser zoom that yields that width. The dialog alone demands 300 CSS pixels before borders. Flipping or shifting the popover cannot fit that box into the available width, and the dialog's vertical scrolling provides no way to bring offscreen controls into view. The panel should shrink to the available width.
- evidence: read
- severity: medium
- size: line
- cause: fixed inline size without a viewport bound
- confidence: sure

## The title-bar action group fails to align to the trailing edge in RTL

- where: packages/labkit/src/trial/Trial.less:153 (lk-trial__titlebar-actions)
- scenario: Put a lab with a short trial title inside an Arabic or Hebrew page with `dir="rtl"`. The flex row runs right to left, but the auto left margin puts the free space after the actions. The buttons sit next to the title, with empty space at the left edge where the trailing group belongs.
- evidence: read
- severity: low
- size: line
- cause: physical auto margin on a direction-dependent flex row
- confidence: sure

## The default Trial story presents buttons that cannot perform their actions

- where: packages/labkit/src/trial/Trial.stories.tsx:40 (Harness)
- scenario: Click the enabled Clone trial button in the Default story. TrialChrome calls the lab's cloneTrial command, which the harness defines as a no-op, so the story stays at one trial. Reset and snapshot commands are also stubbed out while their buttons remain enabled. The interactive fixture should exercise the commands it offers.
- evidence: read
- severity: low
- size: function
- cause: enabled built-in controls wired to stub commands
- confidence: sure

## Files read

packages/labkit/src/trial/FloatSidebar.tsx
packages/labkit/src/trial/LoupeDropper.tsx
packages/labkit/src/trial/MissingTrial.tsx
packages/labkit/src/trial/Trial.less
packages/labkit/src/trial/Trial.stories.tsx
packages/labkit/src/trial/Trial.tsx
packages/labkit/src/trial/TrialBody.tsx

<!-- done: 4 findings, files read: 7 -->
