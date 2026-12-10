# Findings: ui.components.Keycaps_1

## CustomSeparator story's ` then ` separator loses its spaces, so it does not render `G then I`
- where: packages/ui/src/components/Keycaps/KeySequence.stories.tsx:136 (CustomSeparator)
- scenario: `separator: ' then '` is rendered in `<span className={s.sep}>`, which `Keycaps.module.css:58` makes `display: inline-flex`. The text becomes an anonymous flex item, and its leading and trailing whitespace collapses away. The row shows `G`, `then`, `I` separated only by the row's 3px gap, not the `G then I` the story's blurb promises. Any consumer copying the story's separator gets the same result.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycaps.module.css (or the story: a separator without padding spaces, plus a gap on `.sep`)
- size: line
- cause: whitespace trimmed in an inline-flex separator
- confidence: likely

## InverseOptional story says the dotted border takes the legend color; the stylesheet gives it a different one
- where: packages/ui/src/components/Keycaps/Keycap.stories.tsx:97 (InverseOptional doc)
- scenario: the blurb says "the border becomes dotted in the legend color, and the legend drops to 60% opacity". `Keycaps.module.css:183-187` sets the legend to `color-mix(var(--wzl-fg) 60%)` and the border to `color-mix(var(--wzl-fg) 40%)`, so the border is fainter than the legend. Its own comment says "the dotted border to 40%". The story documents a look the component does not draw.
- evidence: read
- severity: low
- size: line
- cause: story doc drifted from the CSS
- confidence: sure

## Marked story says "Set `linger` to hide it", but its default already sets `linger: 2`
- where: packages/ui/src/components/Keycaps/KeyDiagram.stories.tsx:64 (Marked)
- scenario: the story's args are `{ linger: 2 }`, so the diagram starts hidden (`opacity: 0`, `inert`) until a key it draws is held. A reader following the blurb sees an empty canvas and is told to set something that is already set. The way to keep it showing is to set `linger` to 0, which the story maps to `undefined`.
- evidence: read
- severity: low
- size: line
- cause: story doc inverted relative to its args
- confidence: sure

## Files read
packages/ui/src/components/Keycaps/KeyBank.stories.tsx
packages/ui/src/components/Keycaps/KeyBank.tsx
packages/ui/src/components/Keycaps/KeyDiagram.module.css
packages/ui/src/components/Keycaps/KeyDiagram.stories.tsx
packages/ui/src/components/Keycaps/KeyDiagram.tsx
packages/ui/src/components/Keycaps/KeySequence.stories.tsx
packages/ui/src/components/Keycaps/KeyboardLayout.stories.tsx
packages/ui/src/components/Keycaps/Keycap.stories.tsx

<!-- done: 3 findings, files read: 8 -->
