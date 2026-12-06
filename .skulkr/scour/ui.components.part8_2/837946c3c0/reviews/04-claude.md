# Findings: ui.components.part8_2

## Switch thumb sits off-center: the track is content-box, so its 1px border pushes the 12px thumb 2px high and 2px short of the "on" end
- where: packages/ui/src/components/Switch/Switch.module.css:12 (.track / .thumb)
- scenario: `.track` is `width: 28px; height: 16px; border: 1px solid transparent` with no `box-sizing` (no global reset exists: theme/src sets none, and other components such as Checkbox/box.module.css set `border-box` themselves). The border box is therefore 30×18 and the padding box 28×16. The thumb (12×12, `top: 1px; inset-inline-start: 1px`) lies in the padding box: 2px from the top edge of the border box but 4px from the bottom; off, 2px from the start; on (`translateX(12px)`), 4px from the end. Indeterminate (`translateX(6px)`) sits at 7..19 of 28, 1px left of center. Expected: equal gaps all round (either `box-sizing: border-box` on `.track`, or a 14px thumb / 13px translate). Switch.browser.test.tsx's `thumbAt` rounds the fraction, so it cannot see this.
- evidence: read (git show 7505ef5da9 changed the visible 1px border to a transparent one, keeping the content-box geometry)
- severity: low
- size: line
- cause: content-box track with a border
- confidence: likely

## StatRow keys figures by label, so two figures with the same word collide
- where: packages/ui/src/components/StatRow/StatRow.tsx:64 (StatRow)
- scenario: `stats` such as `[{ label: 'p50', value: '12ms' }, { label: 'p50', value: '30ms' }]` (one per series), with no `key`, gives two children with key `p50`. React warns, and when the list is reordered or one is removed, the wrong StatItem is reused: its `--stat-accent` layout effect and the tooltip trigger state stick to the wrong figure. The rest of this package handles this through `repeatKeys` (SpanStrips.tsx:83, SwatchButton.tsx `swatchKeys`), which makes repeated ids unique. StatRow answers the same question a second way and gets it wrong.
- evidence: read
- severity: low
- fix: packages/ui/src/components/StatRow/StatRow.tsx
- size: line
- cause: raw label used as React key; repeatKeys not used
- confidence: sure

## A `clock` figure is held only to 5ch, so an elapsed time past an hour moves what follows it
- where: packages/ui/src/components/StatRow/StatRow.module.css:41 (.clock .value)
- scenario: the `clock` tone promises (StatRow.tsx:5, story "Spread") a width fixed "so its changing digits never move what follows". `min-width: 5ch` covers `9:41` to `59:59`. An elapsed clock that reaches `1:00:00` (7ch) widens the figure, and in `justify: 'between'` every later figure shifts at that moment. The same happens at `100:00` for a minutes-only clock. Expected: a width sized for the widest value the clock shows, or a doc that limits the promise to under an hour.
- evidence: read
- severity: low
- size: line
- cause: fixed width sized for m:ss / mm:ss only
- confidence: sure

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

<!-- done: 3 findings, files read: 21 -->
