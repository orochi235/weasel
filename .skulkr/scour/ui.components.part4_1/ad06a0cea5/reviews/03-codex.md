## The size scale shows the relative code size as a scale step
- where: packages/ui/src/components/Foundations/sizeScale.story.tsx:9 (SIZE_TOKENS)
- scenario: Open Foundations → Typography at the default density. The manifest prefix filter puts `--wzl-font-size-code` in the same list as the six size steps, and SizeRow demonstrates it in the body face. The code token is a relative sizing rule paired with the code face, so the gallery should present the six ramp steps and leave code sizing to the code specimen.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/sizeScale.story.tsx
- size: line
- cause: token prefix also matches the code sizing rule
- confidence: sure

## Responsive font-size overrides leave the displayed pixel size stale
- where: packages/ui/src/components/Foundations/sizeScale.story.tsx:14 (SizeRow)
- scenario: In the Forge Foundations story, override `--wzl-font-size-md` with `4vw` in the CSS Vars panel and resize the trial by resizing the browser window. The edit first refreshes the row, but subsequent viewport width changes resize the sample without any observed DOM mutation in the frame. The label keeps the pixel value measured at the previous width, though it should match the sample's current font size.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/sizeScale.story.tsx
- size: function
- cause: measurement invalidation ignores viewport resizing
- confidence: sure

## Files read

packages/ui/src/components/Foundations/modeScope.story.tsx
packages/ui/src/components/Foundations/section.story.tsx
packages/ui/src/components/Foundations/sizeScale.story.tsx
packages/ui/src/components/Foundations/themeEdits.story.ts

<!-- done: 2 findings, files read: 4 -->
