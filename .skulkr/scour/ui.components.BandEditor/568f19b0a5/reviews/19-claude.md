## A held (read-only or disabled) BandEditor still shows its edit cursors and is not dimmed
- where: packages/ui/src/components/BandEditor/BandEditor.module.css:38 (.ruler, .band, .seam, .root)
- scenario: render `<ReadOnly><BandEditor …/></ReadOnly>` or `disabled`. The root carries `data-held` (BandEditor.tsx:155), but the stylesheet has no `[data-held]` rule, so the ruler keeps `cursor: crosshair` (promising a split that `hold.gate` refuses), interior bands keep `cursor: grab`, and the range edges keep `cursor: ew-resize`; a disabled editor is drawn at full strength. Sibling editors answer this: CurveEditor.module.css:18-31 sets `cursor: default` under `.root[data-held]`, and `opacity: 0.5` / `--wzl-disabled-filter` / `not-allowed` under `[data-held='disabled']`; GradientEditor's handle overlay does the same. Should: the same held rules here.
- evidence: read
- severity: medium
- size: line
- cause: held state never styled in this component's CSS
- confidence: likely

## Band buttons carry `aria-readonly`, which the button role does not take
- where: packages/ui/src/components/BandEditor/BandEditor.tsx:116 (useControlHold call); spread at packages/ui/src/components/BandEditor/BandStrip.tsx:78
- scenario: a read-only BandEditor: `useControlHold(props)` runs with the default `readonlyRole: true`, so `hold.focus` holds `aria-readonly="true"`, and BandStrip spreads it onto every band `<button>`. ARIA allows `aria-readonly` on slider, textbox, gridcell etc., not on button (axe `aria-allowed-attr`). The hold fixture documents exactly this case ("`readonlyRole: false` is a target whose role takes no `aria-readonly`, such as a button, which must not carry it"), and Timeline, Transport, SwatchGrid, DataGrid pass `readonlyRole: false`. BandEditor.hold.test.tsx currently asserts the invalid attribute on the bodies. Should: bands drop `aria-readonly` (the edge handles and seams, role slider, may keep it), e.g. a second hold with `readonlyRole: false` for the bands, or strip it from the spread there.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx, packages/ui/src/components/BandEditor/BandStrip.tsx, packages/ui/src/components/BandEditor/BandEditor.hold.test.tsx
- size: function
- cause: default readonlyRole applied to button targets
- confidence: sure

## With an empty `value`, the min edge announces `aria-valuemin`/`aria-valuemax` equal to `max`
- where: packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx:67 (edgeReach call) and :117-118
- scenario: `value=[]` (ruled a legitimate "not yet loaded" state, docs/unruled.md:3498) with `onRangeChange`: `unitEdges([])` is `[1]`, so in `edgeReach` `n = 0` and `[].every(Boolean)` is true ("all locked"), giving `[edges[0], edges[0]] = [1, 1]` for the min edge too. The "Range start" slider then has `aria-valuemin = aria-valuemax = fromBase(1) = max` while `aria-valuenow = min`, an out-of-range value a screen reader reports. Should: with no bands, the edges either take no reach or report `[min, max]` coherently.
- evidence: read
- severity: low
- size: line
- cause: unitEdges of no bands lacks the 0 edge; vacuous allLocked
- confidence: sure

## Files read
packages/ui/src/components/BandEditor/BandEditor.module.css
packages/ui/src/components/BandEditor/BandEditor.stories.tsx
packages/ui/src/components/BandEditor/BandEditor.tsx
packages/ui/src/components/BandEditor/BandRuler.tsx
packages/ui/src/components/BandEditor/BandStrip.tsx
packages/ui/src/components/BandEditor/DraftGhost.tsx
packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx
packages/ui/src/components/BandEditor/bandCommands.ts
packages/ui/src/components/BandEditor/bands.ts
packages/ui/src/components/BandEditor/index.ts
packages/ui/src/components/BandEditor/retag.ts
packages/ui/src/components/BandEditor/scale.ts
packages/ui/src/components/BandEditor/seamGhost.ts
packages/ui/src/components/BandEditor/track.ts
packages/ui/src/components/BandEditor/useBandDraft.ts
packages/ui/src/components/BandEditor/useTrackPointer.ts

<!-- done: 3 findings, files read: 16 -->
