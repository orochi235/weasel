# Findings: ui.components.BandEditor

## A read-only editor puts `aria-readonly` on its band `<button>`s, an attribute the button role does not take
- where: packages/ui/src/components/BandEditor/BandStrip.tsx:78 (BandStrip renderRegion, `{...hold.focus}`)
- scenario: `<BandEditor readOnly … />` (or inside `<ReadOnly>`): `useControlHold(props)` runs with the default `readonlyRole = true`, so `hold.focus` carries `aria-readonly: true`, and BandStrip spreads it onto every band `<button>`. `aria-readonly` is not a supported attribute on role `button` (ARIA 1.2), so axe reports `aria-allowed-attr` on each band, and assistive technology ignores or misreports it. The slider-role targets (seams, range ends) can take it; the buttons should get the hold without it (controlHold's own doc: "`aria-readonly` is left off where the role does not take it").
- evidence: read (controlHold.tsx:73-76 builds `focus` with `aria-readonly` whenever read-only and `readonlyRole`; BandEditor.tsx calls `useControlHold(props)` with no options; BandStrip.tsx spreads `hold.focus` on `<button>`)
- severity: low
- fix: packages/ui/src/components/BandEditor/BandStrip.tsx
- size: line
- cause: slider-role hold attrs spread onto a button
- confidence: sure

## A merge from the keyboard inside a shadow root drops focus to the document instead of handing it to the absorbing band
- where: packages/ui/src/components/BandEditor/bandCommands.ts:97 (mergeSelected)
- scenario: the editor is rendered inside an open shadow root (a web-component host). Focus a band, press `x`: `root.ownerDocument.activeElement` is the shadow *host*, not the focused band, so `merged?.contains(...)` is false. The code takes the `else` branch (`onSelectionChange(selected - 1)`) and never calls `absorbing.focus()`; React then removes the focused button and keyboard focus falls to `<body>`, so the next `x` / arrow does nothing. Reading the event's own target (`e.target`, which is the focused band within the root's tree), or `root.getRootNode().activeElement`, gives the band in both cases.
- evidence: read
- severity: low
- size: line
- cause: document.activeElement read across a shadow boundary
- confidence: likely

## The `RescaleTheRange` story (and `Wrapper`) reseeds `min`/`max` from controls but not the bands, so raising `min` past a seam draws an inverted band
- where: packages/ui/src/components/BandEditor/BandEditor.stories.tsx:152 (RangeWrapper)
- scenario: in RescaleTheRange, set the `min` control to 0.1 (above the seams at 1/24 and 1/12). `useSeeded(min)` resets `from` to 0.1, but `value` keeps its `useState(initial)` bands, so band 0 runs 0.1 → 1/24 and band 1 runs 1/24 → 1/12: negative-width bands, seams drawn clamped at the left end, and an edge drag measured from unclamped edges. The other stories (`Wrapper`) have the same gap when `min`/`max` controls move. The reference example should either refit the bands to the new range or reseed `value` with it.
- evidence: read
- severity: low
- size: function
- cause: story seeds range but not bands from controls
- confidence: likely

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
