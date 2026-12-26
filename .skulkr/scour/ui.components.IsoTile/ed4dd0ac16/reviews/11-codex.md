## A tile reports its own focus when a child control receives focus
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:80 (IsoTile)
- scenario: Put an SVG link inside a pickable tile and tab from outside the tile directly to the link. React bubbles the link's focus event to the tile, which calls the tile's onFocus even though the link owns focus. Tabbing from the tile to its link likewise fires the tile's onBlur followed by a spurious onFocus. The tile should report focus on its own button only.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: unfiltered bubbling focus events
- confidence: sure

## One pointer leaving clears a tile still hovered by another
- where: packages/ui/src/components/IsoTile/TracedTile.tsx:31 (TracedTile)
- scenario: On a touch-enabled laptop, leave the mouse over an item, then touch and lift a finger on the same item. Pointer enter for the touch replaces the mouse's hover claim. When the touch pointer leaves, the tile releases its only claim and the highlight disappears while the mouse remains over it. The trace should retain the mouse's claim.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/IsoTile.tsx
- size: design
- cause: a single hover slot for multiple pointers
- confidence: sure

## A pickable chart tile with an empty title loses its accessible name
- where: packages/ui/src/components/IsoTile/TracedTile.tsx:36 (TracedTile)
- scenario: Map an item with key 'd1' and a blank optional title field to a pickable shelf or stack. The tile renders an empty aria-label and an empty SVG title with no text on its faces, leaving an unnamed button. The key should name the button when there is no usable title.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: name fallback checks absence only
- confidence: sure

## Increasing the shelf label font lets labels overlap the tiles
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:66 (TileShelf)
- scenario: Set --wzl-font-size-2xs to 30px as in the browser test for shelf font changes. The chart expands each group's width, but the labels still have baselines 11 units below the board. The capital letters extend above the board into the standing tiles. The label row should make vertical room for the same font size it measures for width.
- evidence: read
- severity: medium
- fix: packages/ui/src/useTextWidths.ts, packages/ui/src/components/IsoTile/TileStacks.tsx, packages/ui/src/components/IsoTile/tileStacksLayout.ts
- size: function
- cause: fixed label row height paired with theme-driven font size
- confidence: sure

## Replacing the trace while a tile is hovered can leave onTrace reporting null
- where: packages/ui/src/components/IsoTile/useTrace.ts:27 (useTrace)
- scenario: Hover item 'a' in a chart using its own trace, then pass it a freshly shared trace while the pointer stays put. The tile's layout cleanup releases 'a' on the old trace while the chart's passive listener still hears it, so onTrace receives null. The tile's new layout effect claims 'a' on the new trace before the chart subscribes there. The chart consequently shows 'a' but its callback's last value is null, potentially clearing a separate chart driven by that callback.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TracedTile.tsx
- size: design
- cause: child claim effects run before parent subscription setup
- confidence: sure

## Synchronously removing a hovered tile from onTrace can strand its claim
- where: packages/ui/src/components/IsoTile/TracedTile.tsx:27 (TracedTile)
- scenario: Use a shared trace and have onTrace synchronously filter out the newly hovered item with React DOM's flushSync so another component can measure the filtered chart. The trace calls onTrace inside claim, before the tile saves the returned release function. Unmount cleanup therefore has no release to call. The shared trace keeps showing the removed tile's key even after the mouse leaves the chart.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/tileTrace.ts
- size: design
- cause: claim publication precedes registration of its cleanup
- confidence: sure

## A nested trace change back to the same key can notify a subscriber twice
- where: packages/ui/src/components/IsoTile/tileTrace.ts:29 (createTileTrace)
- scenario: Subscribe one listener that claims a temporary preview key 'b' on seeing 'a' and immediately releases it, with a guard to run only once. Subscribe a second listener that records the current item. The nested release delivers 'a' to the second listener, then the outer notification resumes and delivers 'a' again because traced has returned to its original value. Consecutive unchanged keys should produce one notification.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: reentrancy guard compares keys instead of notification versions
- confidence: sure

## Unsubscribing during a trace notification still lets the removed listener run
- where: packages/ui/src/components/IsoTile/tileTrace.ts:29 (createTileTrace)
- scenario: The first subscriber closes a trace inspector when an item becomes active and calls its trace unsubscribe during teardown. If the inspector's subscriber was registered after the first subscriber, it still runs for that same change and can try to update its disposed inspector. The notification should honor the unsubscribe before calling it.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: listener snapshot is dispatched without checking current membership
- confidence: sure

## Combining regular ticks with a milestone tick can draw the same label twice
- where: packages/ui/src/components/IsoTile/tileStacksLayout.ts:22 (ticksFor)
- scenario: A caller combines regular ticks [1, 5, 10] with a milestone at column 5. Both copies of 5 survive and render at the same coordinates with the same React key. The label is overpainted, and duplicate keys make updates to these children ambiguous. Each column should receive one tick label.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: repeated tick values become repeated React keys
- confidence: sure

## Clicking a child control inside shadow DOM also picks the tile
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:72 (IsoTile)
- scenario: Put a web component containing a native button in an open shadow root inside a tile's SVG foreignObject child. Clicking the inner button triggers its action and also the tile's onClick. The browser retargets the event to the custom-element host, which the helper does not recognize as a control. The documented child-control behavior should leave the click to the button.
- evidence: read
- severity: low
- fix:
- size: line
- cause: click handling uses the retargeted element instead of the composed path
- confidence: sure

## Releasing a trace can overwrite a new claim made during the release notification
- where: packages/ui/src/components/IsoTile/TracedTile.tsx:32 (TracedTile)
- scenario: An integrator restores focus to a selected tile when a trace releases during keyboard navigation. If the onTrace callback refocuses the same tile synchronously while its blur handler releases its focus claim, the nested focus event saves a fresh claim. The outer release then clears the saved disposer. Blurring again or unmounting the tile has no disposer to call, leaving the trace stuck.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clearing the claim slot after synchronous notification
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

<!-- done: 11 findings, files read: 18 -->
