## A clock-tone StatRow figure past an hour outgrows its fixed width and moves the figures after it
- where: packages/ui/src/components/StatRow/StatRow.module.css:42 (.clock .value)
- scenario: `{ label: 'elapsed', value: '59:59', tone: 'clock' }` ticking to `'1:00:00'` grows the value from 5ch to 7ch; the `.stat` widens and every figure after it in a `justify: 'start'` row shifts right (in `'between'`, the gaps re-spread). `StatTone`'s doc promises "held to a fixed width so its changing digits never move what follows", but `min-width: 5ch` only covers `m:ss`/`mm:ss`; elapsed times past an hour are ordinary for the dashboards this serves.
- evidence: read
- severity: low
- fix: packages/ui/src/components/StatRow/StatRow.module.css, packages/ui/src/components/StatRow/StatRow.tsx
- size: line
- cause: fixed width sized for mm:ss only
- confidence: sure

## StatRow keys figures by label alone, so two stats with the same word collide
- where: packages/ui/src/components/StatRow/StatRow.tsx:64 (StatRow)
- scenario: `stats=[{ label: 'fixed', value: '30' }, { label: 'fixed', value: '5', tone: 'estimate' }]` (no `key`) gives two children keyed `fixed`: React warns and may reuse one `StatItem` for the other on reorder, so the layout effect setting `--stat-accent` can leave one figure's accent on the other. The sibling components (SpanStrips, SwatchGrid) already de-duplicate keys through `repeatKeys`; StatRow answers the same question differently.
- evidence: read
- severity: low
- size: line
- cause: key not de-duplicated (repeatKeys unused)
- confidence: sure

## An arrow key during a SpanStrip drag reports the seek as let go while the pointer still holds
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:33 (onKeyDown)
- scenario: press and drag on a seekable strip (onSeek(ms, true) per move), then press ArrowRight while the button is still down: onKeyDown calls `onSeek(x, false)`, telling the caller the hold ended (a player resumes / commits), then the next pointermove sends `held: true` again and the release sends a final `false`. The hook's doc says only letting go, a lost pointer or Escape send `held` false. The key path should be ignored (or sent held) while `session.current?.active`. The same handler also preventDefaults and acts on Alt/Ctrl/Meta+Arrow (e.g. Alt+Left, browser Back), since it never checks modifiers.
- evidence: read
- severity: low
- size: line
- cause: key handler ignores an open pointer session and modifiers
- confidence: likely

## Switch's thumb sits 1px high and closer to the start than the end, because the track is content-box
- where: packages/ui/src/components/Switch/Switch.module.css:11 (.track / .thumb)
- scenario: no rule in `packages/ui` or `packages/theme` sets `box-sizing: border-box` globally (the components that want it set it themselves), so `.track` is 28×16 inside a 1px border. The absolutely placed thumb (12×12, `top: 1px; inset-inline-start: 1px`) is positioned in that 28×16 padding box: 1px above it and 3px below, and when selected (`translateX(12px)`) 1+12=13px from the start, leaving 3px at the end versus 1px at the start when off. The thumb is visibly off-center vertically and the on/off insets differ. Either `box-sizing: border-box` on `.track` or `top/inset: 2px` with a 14px travel would center it.
- evidence: read
- severity: low
- size: line
- cause: geometry assumes border-box on a content-box track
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
