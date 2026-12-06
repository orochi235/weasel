## StatRow keys its items by `key ?? label`, so two stats sharing a word collide
- where: packages/ui/src/components/StatRow/StatRow.tsx:63 (StatRow)
- scenario: `stats=[{label:'files', value:'12'}, {label:'files', value:'3', tone:'estimate'}]` (two groups each with a "files" count, no `key` given) → React warns of duplicate keys and may reuse one `StatItem` (its ref, its accent layout effect, an open tooltip) for the other on reorder. Every other list in the kit (SpanStrips, SwatchGrid) keys through `repeatKeys`, which tells a repeated id apart; StatRow answers the same question a second way.
- evidence: read
- severity: low
- fix: packages/ui/src/components/StatRow/StatRow.tsx
- size: line
- cause: key not passed through repeatKeys
- confidence: sure

## A `clock` figure is held to 5ch, so an h:mm:ss clock still moves what follows it
- where: packages/ui/src/components/StatRow/StatRow.module.css:42 (.clock .value)
- scenario: `{ label: 'elapsed', value: '59:59', tone: 'clock' }` ticking to `'1:00:00'` → the value grows from 5ch to 7ch, widening its stat and shifting every figure after it in a `justify="start"` row, which `StatTone`'s doc ("held to a fixed width so its changing digits never move what follows") promises against. Elapsed clocks over an hour are ordinary.
- evidence: read
- severity: low
- fix: packages/ui/src/components/StatRow/StatRow.module.css, packages/ui/src/components/StatRow/StatRow.tsx
- size: line
- cause: fixed min-width sized for mm:ss only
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

<!-- done: 2 findings, files read: 21 -->
