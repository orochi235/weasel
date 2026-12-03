# Findings: ui.components.BandEditor

## The Mac "delete" key (Backspace) does not merge the selected band
- where: packages/ui/src/components/BandEditor/bandCommands.ts:11 (bandKey)
- scenario: a Mac user selects a band and presses the key labeled "delete", which reports `e.key === 'Backspace'`. `bandKey` accepts only `'Delete'`, so nothing happens. The docs and the `MergeWithDeleteOrX` story promise Delete merges, and on a Mac laptop the forward Delete key needs fn. GradientEditor answers the same question the other way: `GradientStops.tsx:118` takes `Delete` or `Backspace`. The two editors disagree.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: line
- cause: Backspace missing from the key table
- confidence: sure

## A long band label never shows an ellipsis and is cut off at both ends
- where: packages/ui/src/components/BandEditor/BandEditor.module.css:150 (.bandContent)
- scenario: a `renderBand` label wider than its band. `.bandContent` is a flex item of `.band` (`display: flex; justify-content: center`). Its `overflow-x: clip` does not make it a scroll container, so its automatic `min-width` stays at min-content and it never shrinks below its text. So `text-overflow: ellipsis` never applies. The text overflows evenly on both sides of the centered band, and `.band { overflow: hidden }` cuts off the start and end of the name. It should truncate with an ellipsis at the end. `min-width: 0` on `.bandContent` (or `max-width: 100%`) is missing.
- evidence: read (CSS Flexbox §4.5: the automatic minimum size applies to items that are not scroll containers)
- severity: medium
- size: line
- cause: flex item min-width:auto with overflow clip
- confidence: likely

## A tagged band list speaks and labels the range's upper end untagged
- where: packages/ui/src/components/BandEditor/retag.ts:45 (bandName); BandEditor.tsx:177 (max end label)
- scenario: the consumer tags each `from` with a unit or display, e.g. `tag(v, display, mm)`. Every interior band's upper bound goes through `retag(next.from, to)` and is spoken in its tag. The last band's upper bound is the bare number `to`, so `presentRange` speaks it with the editor's fallback `display`, without the unit, e.g. "10 mm to 20". The ruler's end labels also disagree with each other. The min end shows `shown[0].from` (tagged), but the max end shows `hi` (untagged). The max edge's `aria-valuetext` gets no `tagged` either (BandEditor.tsx:143). One option is to retag `to` from the band's own tag (`retag(band.from, to)`) for the last band and the max end.
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/retag.ts, packages/ui/src/components/BandEditor/BandEditor.tsx
- size: function
- cause: max has no tag source; band's own tag not reused
- confidence: likely

## A range end snapped to a tick commits off the tick's value, unlike a snapped seam
- where: packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx:66 (fromBase), with useTrackPointer.ts:22
- scenario: on the default log scale, drag the max edge within the snap radius of a tick at 1/4. `pointerUnit` snaps to `position(1/4)`, and `fit` turns that back into a value with `unit.invert(u)`. The round trip through log/exp gives a value like 0.25000000000000006, not 0.25, and `onRangeChange` gets that. A seam snapped to the same tick lands exactly on the tick value (Slider's stop snap returns the stop itself). `fromBase` already special-cases the limits for this reason but not the ticks. When the min end lands a hair above its tick, the ruler's `tick.at >= axisMin` filter (BandEditor.tsx:172) drops that tick from the ruler.
- evidence: read
- severity: low
- size: function
- cause: snapped value round-tripped through track units
- confidence: likely

## Pressing `s` with a selectedIndex past the band list throws
- where: packages/ui/src/components/BandEditor/bandCommands.ts:96 (onRootKeyDown → bandBounds)
- scenario: the consumer controls `selectedIndex` and replaces `value` with a shorter list without clearing the selection (or passes an empty list with a selection). Focus is in the editor and the user presses `s`. `bandBounds(committed, selectedIndex, …)` reads `bands[index].from` or `bands[index + 1].from` from an undefined entry and throws a TypeError in the key handler. `x`/`Delete` (`mergeBand`) and `l` (`toggleLock`) guard the index and do nothing; `s` should do the same.
- evidence: read
- severity: low
- size: line
- cause: unguarded index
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

<!-- done: 5 findings, files read: 16 -->
