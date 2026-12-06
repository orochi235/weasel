## A standalone `SwatchButton` with a glyph draws the glyph over an ancestor, not the swatch
- where: packages/ui/src/components/SwatchGrid/SwatchGrid.module.css:2 (.grid > .swatch / .glyph)
- scenario: `SwatchButton` is public (`SwatchGrid/index.ts` exports it, and its CHANGELOG shows it used on its own with `data-slot`). Rendered outside a `SwatchGrid` grid or ring with `option.glyph` set, the button is `position: static` (only `.grid > .swatch` and `.ring > .swatch` are positioned), so `.glyph { position: absolute; inset: 0 }` resolves against the nearest positioned ancestor and covers that box instead of the swatch. When the swatch takes keyboard focus, `.swatch:focus-visible { position: relative }` kicks in and the glyph jumps back onto it, then jumps away again on blur. The glyph should always sit centered on its own swatch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.module.css
- size: line
- cause: containing block given only by the parent selector, not by `.swatch` itself
- confidence: likely

## StatRow keys stats by label, so two stats with the same word collide
- where: packages/ui/src/components/StatRow/StatRow.tsx:64 (StatRow)
- scenario: `stats=[{label:'fixed', value:'3'}, {label:'fixed', value:'5', accent:…}]` with no `key` (for example, one row per series that reuses a word) gives two children the key `fixed`. React warns, and when the list reorders or shrinks it can reuse the wrong `StatItem`, which carries the `--stat-accent` it set through a ref. Other lists in the package (`SpanStrips`, `SwatchGrid`) go through `repeatKeys` to tell repeated ids apart. StatRow decides the same question its own way and gets it wrong.
- evidence: read
- severity: low
- fix: packages/ui/src/components/StatRow/StatRow.tsx
- size: line
- cause: raw label used as React key instead of repeatKeys
- confidence: sure

## A `clock` stat's fixed width holds only up to five characters, so an elapsed time past an hour moves what follows it
- where: packages/ui/src/components/StatRow/StatRow.module.css:40 (.clock .value)
- scenario: `StatTone` 'clock' promises "held to a fixed width so its changing digits never move what follows". `min-width: 5ch` covers `9:41` and `59:59`. At `1:00:00` (7ch, the usual h:mm:ss form of an elapsed time) the value widens and pushes the next figures, or rewraps the row. The same happens with any clock carrying seconds and hours, such as `10:00:00`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/StatRow/StatRow.module.css, packages/ui/src/components/StatRow/StatRow.tsx
- size: line
- cause: hard-coded 5ch width shorter than common clock formats
- confidence: sure

## SpanStrip's slider keys ignore modifiers and swallow browser and OS shortcuts
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:33 (onKeyDown)
- scenario: with a seekable strip focused, Alt+ArrowLeft (browser Back), Cmd+ArrowLeft and Ctrl+ArrowRight still seek and call `preventDefault()`, because `arrowMove(e.key, e.shiftKey)` reads only Shift. A modified arrow should be left to the browser.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/useSpanSeek.ts
- size: line
- cause: no check for alt/ctrl/meta before handling arrows
- confidence: likely

## Files read
packages/ui/src/components/SpanStrip/SpanStrip.tsx
packages/ui/src/components/SpanStrip/SpanStrips.tsx
packages/ui/src/components/SpanStrip/index.ts
packages/ui/src/components/SpanStrip/spanLayout.ts
packages/ui/src/components/SpanStrip/useSpanSeek.ts
packages/ui/src/components/Spinner/Spinner.module.css
packages/ui/src/components/Spinner/Spinner.tsx
packages/ui/src/components/Spinner/index.ts
packages/ui/src/components/StatRow/StatRow.module.css
packages/ui/src/components/StatRow/StatRow.stories.tsx
packages/ui/src/components/StatRow/StatRow.tsx
packages/ui/src/components/StatRow/index.ts
packages/ui/src/components/SwatchGrid/SwatchButton.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.module.css
packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.tsx
packages/ui/src/components/SwatchGrid/SwatchRings.tsx
packages/ui/src/components/SwatchGrid/index.ts
packages/ui/src/components/SwatchGrid/ringPlan.ts
packages/ui/src/components/Switch/Switch.module.css
packages/ui/src/components/Switch/Switch.stories.tsx

<!-- done: 4 findings, files read: 21 -->
