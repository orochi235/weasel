# Findings: ui.components.part8_2

## StatRow keys its figures by label, so two figures with one label collide
- where: packages/ui/src/components/StatRow/StatRow.tsx:64 (StatRow)
- scenario: `stats=[{ label: 'total', value: '3' }, { label: 'total', value: '9' }]` (say, two groups' totals with no `key`) → both items get React key `'total'`; React warns about duplicate keys, and on reorder or removal it can reuse one item's state (its tooltip trigger, its `--stat-accent` effect) for the other. Sibling components in this package (`SpanStrips`, `SwatchGrid` through `swatchKeys`) key through `repeatKeys`, which tells a repeated id apart by how many came before; StatRow answers the same question a second way and gets it wrong for repeats.
- evidence: read
- severity: low
- fix: packages/ui/src/components/StatRow/StatRow.tsx
- size: line
- cause: raw label as React key, not repeatKeys
- confidence: sure

## A `clock` figure's fixed width holds only up to five characters, so a longer clock still moves the figures after it
- where: packages/ui/src/components/StatRow/StatRow.module.css:41 (.clock .value)
- scenario: the `clock` tone promises "held to a fixed width so its changing digits never move what follows" (StatRow.tsx:5). `min-width: 5ch` covers `9:41` and `59:59`, but an elapsed clock that passes an hour (`1:00:00`, 7ch) or a format with tenths (`59:59.9`) grows past 5ch and pushes every figure after it on each change of digit count, which is exactly what the tone exists to prevent.
- evidence: read
- severity: low
- fix: packages/ui/src/components/StatRow/StatRow.module.css, packages/ui/src/components/StatRow/StatRow.tsx
- size: line
- cause: hard-coded width sized for m:ss only
- confidence: likely

## `aria-label` on StatRow's `<dl>` names an element that has no role to carry a name
- where: packages/ui/src/components/StatRow/StatRow.tsx:62 (StatRow)
- scenario: `<StatRow aria-label="At a glance" …>` renders `<dl aria-label="At a glance">`. A `<dl>` has no ARIA role that supports naming (HTML-AAM gives it none / generic), so the required `aria-label` prop is not announced by screen readers and is flagged by axe as a prohibited attribute; the row has no accessible name despite the API requiring one. A `role="group"` (or a wrapping named region) would carry it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/StatRow/StatRow.tsx
- size: line
- cause: name on an unnamable element
- confidence: likely

## Spreading every span into `Math.max` throws on very long span lists
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:77 (stripWindow), packages/ui/src/components/SpanStrip/spanLayout.ts:82 (placeSpans)
- scenario: `<SpanStrip spans={…150 000 spans…}>` (a long trace) → `Math.max(0, ...timed(...).map(...))` and `Math.max(1, ...spans.map(...))` pass one argument per span; past the engine's argument limit (~65k–125k in V8/JSC) this throws `RangeError: Maximum call stack size exceeded` and the strip fails to render, where a reduce would not.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/spanLayout.ts
- size: line
- cause: argument spread over an unbounded array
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

<!-- done: 4 findings, files read: 21 -->
