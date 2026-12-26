## Focusing a tile's child link fires the tile's focus callback
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:80 (IsoTile)
- scenario: Put a focusable SVG link in a pickable tile's documented children slot and tab directly to the link. The link's focus event bubbles to the tile and calls its onFocus while only the link has focus. Moving focus from the tile to its link also blurs and immediately reports focus on the tile again.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: bubbling focus handlers do not check the event target
- confidence: sure

## Reentrant trace updates can notify a listener twice for the same change
- where: packages/ui/src/components/IsoTile/tileTrace.ts:31 (createTileTrace)
- scenario: A shared trace subscriber synchronizes a preview by briefly claiming and releasing B when it hears A, with a guard so it does this only once. A later subscriber hears B, then A from the release, then A again when the outer loop resumes. It should hear each change at most once and never receive a superseded notification.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: dispatch checks key equality rather than whether a newer dispatch occurred
- confidence: sure

## A tile stops tracing when one of two pointers leaves it
- where: packages/ui/src/components/IsoTile/TracedTile.tsx:26 (TracedTile)
- scenario: Hover a chart tile with a mouse, then touch the same tile on a touchscreen laptop. The touch pointer enters and replaces the mouse's claim. When the touch lifts and leaves, its leave releases the only stored claim, so the tile fades even though the mouse is still over it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/IsoTile.tsx
- size: design
- cause: one hover slot per tile and callbacks omit pointer identity
- confidence: sure

## Moving focus synchronously from onTrace can leave an unfocused tile traced
- where: packages/ui/src/components/IsoTile/TracedTile.tsx:28 (TracedTile)
- scenario: A chart's onTrace handler responds to focus tracing A by moving focus to B. A's blur runs inside trace.claim before A has stored its release function, so it cannot drop the claim. After focus leaves B, the trace falls back to A even though neither tile has focus.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: synchronous trace notification precedes storing the release
- confidence: sure

## A chart can report the old trace's release and miss its own claim on the new trace
- where: packages/ui/src/components/IsoTile/useTrace.ts:27 (useTrace)
- scenario: Hover A in a chart with onTrace, then join it to an idle shared trace by changing the trace prop while the pointer stays put. The child drops its old claim while the old passive listener still hears it, then claims A on the new trace in its layout effect before the parent's layout listener subscribes. The chart shows A, but the callback's last value is null.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TracedTile.tsx
- size: design
- cause: listener handoff straddles child layout claim migration
- confidence: sure

## An unsubscribed listener can still receive the trace change in progress
- where: packages/ui/src/components/IsoTile/tileTrace.ts:29 (createTileTrace)
- scenario: Subscribe a controller before a preview listener. When the controller hears a key, it closes the preview and unsubscribes that listener. The preview callback still runs for that key because the loop already copied it into the dispatch snapshot.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: dispatch does not check whether a snapshotted listener remains subscribed
- confidence: sure

## Repeated tick positions can leave an obsolete label after a tick update
- where: packages/ui/src/components/IsoTile/TileStacks.tsx:60 (TileStacks)
- scenario: Merge tick positions from two sources, producing [1, 2, 2, 3], then change to [3, 1] on the same chart. Both labels for 2 get the same React key. On the reorder, the keyed reconciliation map retains only the later 2, so the earlier SVG text can remain in the DOM even though the caller removed that tick.
- evidence: read
- severity: low
- fix: packages/ui/src/components/IsoTile/tileStacksLayout.ts
- size: line
- cause: tick positions are filtered without deduplication before use as React keys
- confidence: likely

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
