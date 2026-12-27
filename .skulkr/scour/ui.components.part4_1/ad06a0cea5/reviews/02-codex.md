## ModeScope drops the surrounding palette and tint overrides

- where: packages/ui/src/components/Foundations/modeScope.story.tsx:16 (ModeScope)
- scenario: Render a color-ref or tint-index consumer under a ThemeProvider with its documented palette or tints override, then wrap that consumer in ModeScope to preview it in the opposite mode. The inner ThemeProvider defaults to an empty palette and the theme's own tint list, so a named color can stop resolving and a tint index can pick a different color even though the wrapper is only meant to change mode.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: line
- cause: nested provider omits palette and tints
- confidence: sure

## A responsive font-size override leaves the pixel readout stale after resizing

- where: packages/ui/src/components/Foundations/sizeScale.story.tsx:14 (SizeRow)
- scenario: In the Forge Text story, set `--wzl-font-size-md` to `3vw` in CSS Vars, then resize the browser window so the preview viewport changes width. The sample resizes with the viewport. Its label can retain the old computed pixel size because the effect only runs when the token or the DOM-mutation counter changes, and a viewport resize can change the computed font size without either changing.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: measurements only invalidate on token and DOM changes
- confidence: sure

## The code-size row previews prose typography

- where: packages/ui/src/components/Foundations/sizeScale.story.tsx:20 (SizeRow)
- scenario: Open the Text story with a theme whose code and body families differ, including the built-in theme. The `font-size-code` sample pairs the code size with the body face, so it displays different typography from inline Code, which pairs that size with `--wzl-font-code`.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: line
- cause: all samples use the body face
- confidence: sure

## Files read

packages/ui/src/components/Foundations/modeScope.story.tsx
packages/ui/src/components/Foundations/section.story.tsx
packages/ui/src/components/Foundations/sizeScale.story.tsx
packages/ui/src/components/Foundations/themeEdits.story.ts

<!-- done: 3 findings, files read: 4 -->
