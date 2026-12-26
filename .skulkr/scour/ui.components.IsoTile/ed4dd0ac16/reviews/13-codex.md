## Focusing a nested control fires the tile's own focus callbacks
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:80 (IsoTile)
- scenario: Put an SVG link inside a pickable tile and Tab from the tile onto the link. React bubbles both focus events through the tile, so its onBlur fires for the tile and onFocus fires again for the link even though the tile itself has lost focus. Tabbing away from the link, or unmounting with the link focused, also calls the tile's onBlur. The tile's focus callbacks should describe focus on the tile button.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unfiltered bubbling focus events
- confidence: sure

## Clicking a control inside an open shadow root also activates its tile
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:72 (IsoTile)
- scenario: Render a custom element containing a native button in its open shadow root inside the tile's foreignObject. A click on the button bubbles to the tile with the custom element as its retargeted event target. The tile's click handler runs alongside the button's action. Using the original element from the composed event path would let the existing control walk recognize the inner button.
- evidence: read
- severity: low
- fix:
- size: line
- cause: retargeted click passed to control detection
- confidence: sure

## Leaving a tile with one pointer clears the hover of another pointer still on it
- where: packages/ui/src/components/IsoTile/TracedTile.tsx:26 (TracedTile)
- scenario: Leave a mouse over tile A on a touchscreen laptop, then touch and lift on the same tile without moving the mouse. The touch enter replaces the mouse's claim and the touch leave releases the replacement. A is still under the mouse but its hover disappears until the mouse leaves and enters again.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/IsoTile.tsx
- size: design
- cause: one hover slot for all pointer IDs
- confidence: sure

## Synchronously removing a tile from onTrace leaves its hover claim held
- where: packages/ui/src/components/IsoTile/TracedTile.tsx:28 (TracedTile)
- scenario: An onTrace handler uses flushSync to hide a chart when a particular hover key arrives, for example to mount another view before measuring it. The trace publishes the new key inside trace.claim, before TracedTile stores its release function. Unmount cleanup runs during the callback and cannot release the new claim. A surviving chart using the same trace still shows the removed tile's key, and no subsequent pointer leave can clear it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synchronous notification before claim ownership is recorded
- confidence: sure

## Changing trace during hover tells the chart its key cleared but misses the replacement claim
- where: packages/ui/src/components/IsoTile/useTrace.ts:27 (useTrace)
- scenario: Hover A in a chart with onTrace, then switch it from its local trace to a fresh shared trace while A stays mounted. The tile's layout cleanup releases A on the old trace while the passive listener still hears it and reports null. The tile's layout setup claims A on the new trace before the chart's layout subscription is attached. The chart still highlights A, but its callback ends on null even though its current trace holds A.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TracedTile.tsx
- size: design
- cause: claim migration crosses both subscription lifetimes
- confidence: sure

## A blank tooltip leaves a pickable chart tile without an accessible name
- where: packages/ui/src/components/IsoTile/TracedTile.tsx:36 (TracedTile)
- scenario: A shelf or stack supplies item { key: 'draft', title: '' } to omit visible hover text, with onPick enabled. The nullish fallback passes the empty string to IsoTile as the accessible name and also renders an empty SVG title. The button has neither a usable aria-label nor a title to fall back on, although its key can name it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty tooltip accepted as a button name
- confidence: sure

## A nested claim and release can notify a trace subscriber twice with the same key
- where: packages/ui/src/components/IsoTile/tileTrace.ts:31 (createTileTrace)
- scenario: Subscribe two listeners. When the first sees A it briefly claims B and releases it in the same callback, guarding against recursion. The nested notifications send the second listener B then A. The outer A notification resumes because the current key is A again, so the second listener receives A a second time consecutively despite the subscription's change-only contract.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reentrant dispatch guarded by value equality
- confidence: sure

## Unsubscribing during a trace change can still deliver the notification
- where: packages/ui/src/components/IsoTile/tileTrace.ts:29 (createTileTrace)
- scenario: A trace coordinator subscribes before a detail view does. On a key change the coordinator synchronously disposes the detail view and calls its unsubscribe. The detail listener is still in the dispatch snapshot, so it runs against the disposed view. The trace should stop calling that listener once its last hold has been released.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dispatch snapshot ignores releases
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

<!-- done: 8 findings, files read: 18 -->
