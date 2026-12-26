## Focusing a child control also reports focus on the tile
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:80 (IsoTile)
- scenario: Render a pickable tile with an SVG link as a child, as the children prop permits. Tab to the link and the tile fires its own onFocus and records itself as focused. Leaving the link fires the tile's onBlur too, although the tile button never took focus.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unfiltered bubbling focus events
- confidence: sure

## One pointer leaving clears the trace while another is still on the same tile
- where: packages/ui/src/components/IsoTile/TracedTile.tsx:26 (TracedTile)
- scenario: Put two touch contacts on a tile in the shared-trace story, then lift one while the other stays down. The second enter replaced the first hover claim, and the first leave releases the replacement. Both charts stop tracing the tile before the remaining contact leaves.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/IsoTile.tsx
- size: design
- cause: one hover release slot per tile and no pointer identity in the callbacks
- confidence: sure

## A chart misses its own held key when joining a new trace
- where: packages/ui/src/components/IsoTile/useTrace.ts:27 (useTrace)
- scenario: Hover a tile in a chart with an onTrace callback, then supply a shared trace while that hover remains. The old passive subscription hears null when the old claim is released. TracedTile recreates the hover claim in its child layout effect before the chart's layout effect subscribes to the new trace. The chart still displays the hovered key, but its callback's last notification is null.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TracedTile.tsx
- size: function
- cause: claim migration occurs before subscription migration
- confidence: sure

## A reentrant trace change back to the same key can notify a subscriber twice
- where: packages/ui/src/components/IsoTile/tileTrace.ts:31 (createTileTrace)
- scenario: Register two subscribers. The first briefly claims and releases hover B the first time it sees focus A, for example to preview a linked tile. The nested calls deliver B and then A to the second subscriber. The original A notification resumes and delivers A again because the current key equals its original key.
- evidence: read
- severity: low
- fix:
- size: function
- cause: comparing keys instead of tracking notification generations
- confidence: sure

## Unsubscribing during a trace notification still allows the removed listener to run
- where: packages/ui/src/components/IsoTile/tileTrace.ts:29 (createTileTrace)
- scenario: A subscriber closes a trace-driven inspector by calling its unsubscribe before the inspector's pending turn in that same notification. The inspector listener still runs from the copied listener list, so it can update state or touch resources after teardown.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dispatch snapshot ignores removal before delivery
- confidence: sure

## Combining tick lists can draw duplicate SVG labels with the same React key
- where: packages/ui/src/components/IsoTile/tileStacksLayout.ts:21 (ticksFor)
- scenario: Combine regular axis ticks [1, 5, 10] with the current column [5] for a ten-column chart. Both copies of 5 pass the filter, and TileStacks mounts two labels at the same position with the same React key. The axis should have one label for column 5.
- evidence: read
- severity: low
- fix:
- size: line
- cause: custom ticks are range-filtered without deduplication
- confidence: sure

## Moving focus inside onTrace can leave a blurred tile's claim active
- where: packages/ui/src/components/IsoTile/TracedTile.tsx:28 (TracedTile)
- scenario: A chart's onTrace handler redirects keyboard focus from tile A to tile B synchronously, for example to focus the first actionable item after a summary tile. Claiming A calls onTrace before TracedTile stores A's release function. The resulting blur of A sees no release to invoke. After B later loses focus, A resurfaces as traced even though neither tile is focused.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/tileTrace.ts
- size: function
- cause: a synchronous notification runs before its claim is recorded for cleanup
- confidence: sure

## Files read

packages/ui/src/components/IsoTile/IsoTile.module.css
packages/ui/src/components/IsoTile/IsoTile.stories.module.css
packages/ui/src/components/IsoTile/IsoTile.stories.tsx
packages/ui/src/components/IsoTile/IsoTile.tsx
packages/ui/src/components/IsoTile/TileOutlines.tsx
packages/ui/src/components/IsoTile/TileShelf.module.css
packages/ui/src/components/IsoTile/TileShelf.stories.tsx
packages/ui/src/components/IsoTile/TileShelf.tsx
packages/ui/src/components/IsoTile/TileStacks.module.css
packages/ui/src/components/IsoTile/TileStacks.stories.tsx
packages/ui/src/components/IsoTile/TileStacks.tsx
packages/ui/src/components/IsoTile/TracedTile.tsx
packages/ui/src/components/IsoTile/index.ts
packages/ui/src/components/IsoTile/isoGeometry.ts
packages/ui/src/components/IsoTile/tileShelfLayout.ts
packages/ui/src/components/IsoTile/tileStacksLayout.ts
packages/ui/src/components/IsoTile/tileTrace.ts
packages/ui/src/components/IsoTile/useTrace.ts

<!-- done: 7 findings, files read: 18 -->
