## Trial title-bar actions sit next to the title in right-to-left layouts
- where: packages/labkit/src/trial/Trial.less:153 (.lk-trial__titlebar-actions)
- scenario: Render a wide trial with a short title inside a Hebrew document with dir="rtl". The flex row starts on the right, and margin-left: auto consumes its spare width after the trailing actions. The actions stay next to the title on the right instead of reaching the left edge of the bar.
- evidence: read
- severity: low
- size: line
- cause: physical auto margin on a directional flex row
- confidence: sure

## Floating settings exceed the available width in narrow embeds
- where: packages/labkit/src/trial/Trial.less:185 (.lk-float-sidebar__body)
- scenario: Embed a Lab with sidebar="float" in a 280px-wide iframe and open Trial settings. The dialog insists on a 300px inline size plus any applicable border. Popover placement can shift it and constrain its height, but cannot fit that fixed width inside the frame, so part of the settings or their controls can land outside the visible viewport.
- evidence: read
- severity: medium
- size: line
- cause: fixed dialog width with no viewport cap
- confidence: sure

## A trial waiting for its marks cannot be closed from its tile
- where: packages/labkit/src/trial/Trial.tsx:55 (Trial)
- scenario: In a lab that already has a trial, add another instrument whose AnnotationStorage.load reads a remote store. While that read is pending, the new tile contains only an empty div, so the user has neither a loading status nor the Close trial button that could remove the new tile. A slow or stalled read keeps the tile in this state even though closing it does not require the loaded marks.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/Trial.tsx, packages/labkit/src/trial/MissingTrial.tsx
- size: function
- cause: loading gate replaces the entire tile and its close affordance
- confidence: sure

## Files read

packages/labkit/src/trial/FloatSidebar.tsx
packages/labkit/src/trial/LoupeDropper.tsx
packages/labkit/src/trial/MissingTrial.tsx
packages/labkit/src/trial/Trial.less
packages/labkit/src/trial/Trial.stories.tsx
packages/labkit/src/trial/Trial.tsx
packages/labkit/src/trial/TrialBody.tsx

<!-- done: 3 findings, files read: 7 -->
