## Edge-drag snapping places tick targets on the stretched drawn axis but reads the pointer on the committed axis
- where: packages/ui/src/components/BandEditor/BandEditor.tsx:142 (BandEditor, `useTrackPointer(..., (v) => axis.position(v))`)
- scenario: `onRangeChange` given, `limits` reaching past `max`, a tick beyond `max` (the doc says "one past either end is a target where it lies"). Pull the max end past the track: after the first move `draft.range[1] > max`, so `drawnAxis` stretches `axis` to `[min, hi]` and every tick's `position` shrinks toward 0. `RangeEdgeHandle.fit` reads `pointerUnit` as a unit of the committed axis (`unitScale(scale, min, max)`, its own doc: "track units of the committed axis"), so `attract` compares a committed-axis pointer against stretched-axis targets. The real tick beyond `max` stops pulling, and a phantom target (the tick's stretched position, e.g. 1.0) pulls the end to a value that is not a tick. Which target wins flips from frame to frame as the axis stretches and unstretches, so the end jitters near the tick. Snap targets should come from the committed axis (`unitScale(sc, min, max).position`), whatever the draft draws.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx, packages/ui/src/components/BandEditor/useTrackPointer.ts
- size: line
- cause: snap positions taken from the drawn axis, pointer read on the committed one
- confidence: likely

## `s` with a selection past the last band throws in `bandBounds`
- where: packages/ui/src/components/BandEditor/bandCommands.ts:96 (onRootKeyDown), packages/ui/src/components/BandEditor/bands.ts:41 (bandBounds)
- scenario: the consumer swaps `value` for a shorter list (a preset with 2 bands) and keeps `selectedIndex` at 3. That is a normal controlled-state sequence, since nothing clamps the selection. With focus on a seam or an edge, pressing `s` calls `bandBounds(committed, 3, …)`: `bands[3].from` is undefined, so a TypeError is thrown from the key handler. An empty `value`, which is ruled valid, with `selectedIndex` 0 throws the same way via `bands[1].from`. `x` takes the same out-of-range index and quietly does nothing, so the three keys answer it in three different ways. Bail when `selectedIndex >= committed.length`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: line
- cause: unclamped selected index
- confidence: sure

## `l` with an out-of-range selection fires `onChange` with an unchanged value
- where: packages/ui/src/components/BandEditor/bandCommands.ts:91 (onRootKeyDown, `key === 'l'`)
- scenario: `selectedIndex` is stale (≥ `value.length`) and `onRangeChange` is set. Pressing `l` calls `onChange(toggleLock(committed, selectedIndex))`. `toggleLock` returns `committed` itself for that index, so the consumer gets an `onChange`, which is an undo step, for an edit that changed nothing. The edit protocol says `onChange` fires "never for one that changed nothing". `splitAt` and `mergeSelected` both check `next === committed`, but this path doesn't. The same unconditional call is in `onBandContextMenu`, although there the index always exists.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: line
- cause: missing `===` no-op check
- confidence: sure

## Hovering a selected band drops its accent fill
- where: packages/ui/src/components/BandEditor/BandEditor.module.css:110 (`.band:hover` vs `.selected`)
- scenario: when the pointer is over the selected band, `.band:hover` (specificity 0,2,0) overrides `.selected` (0,1,0). Its `background` shorthand replaces the accent tint with `--wzl-surface-hover`, so the selected band turns gray under the pointer and only the border shows the selection. Locked bands have a `.band.locked:hover` rule that keeps their hatch, but selected bands have nothing equivalent. They need `.selected:hover` (or `.band.selected`) to keep the tint.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandEditor.module.css
- size: line
- cause: selector specificity
- confidence: sure

## The max end ignores the consumer's tagged display that the min end uses
- where: packages/ui/src/components/BandEditor/BandEditor.tsx:180 (ruler `ends`), packages/ui/src/components/BandEditor/BandEditor.tsx:155 (`tagged={edge === 'min' ? shown[0]?.from : undefined}`), packages/ui/src/components/BandEditor/retag.ts:45 (bandName)
- scenario: the consumer tags each `from` with `fraction()` (the documented alternative to `display`, "A tagged `from` uses its own display instead") and leaves `display` at its default. The min end's ruler label and `aria-valuetext` read "1/64", but the max end's read "0.500" in the default three-decimal display. Likewise the last band's spoken range runs from a tagged `from` to a plain `max` number. One range gets two displays, because only bands carry tags and `max` falls back to `display`. The max end could borrow the tag of the last band (or of the first tagged band).
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx, packages/ui/src/components/BandEditor/retag.ts
- size: function
- cause: max has no tag source
- confidence: likely

## Given `onInput`, the editor still draws its own draft, against the edit protocol
- where: packages/ui/src/components/BandEditor/BandEditor.tsx:137 (`const bands = draft?.bands ?? committed`)
- scenario: `docs/conventions.md` ("Edit callbacks") says: "Given `onInput`, the caller owns the preview: the control draws `value`". A caller that clamps or rounds a seam in `onInput` and writes the result back still sees the editor draw the raw pointer position until release, then jump to the caller's value. BandEditor's comment chose to always draw the drag ("whether or not the consumer wires `onInput`"), and `docs/unruled.md` records no exception. So the convention and the component answer the same question differently.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/useBandDraft.ts, docs/conventions.md or docs/unruled.md
- size: function
- cause: component overrides the protocol's preview rule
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

<!-- done: 6 findings, files read: 16 -->
