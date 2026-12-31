## The dope-sheet diamond's focus ring clips at a timeline edge
- where: packages/ui/src/components/Timeline/Timeline.module.css:174 (.root)
- scenario: Tab to the 0 ms key in the Dope story. With the default 9 px handle and the 2 px outline offset by 1 px, the rotated outline reaches about 10.6 px from the key center. The track clips it at 9.75 px. The same calculation leaves too little room at the end of the window.
- evidence: read
- severity: low
- fix:
- size: line
- cause: edge allowance adds the outline width after accounting for rotation
- confidence: likely

## Held key marks block touch scrolling through the lane list
- where: packages/ui/src/components/Timeline/Timeline.module.css:81 (key and handle touch action)
- scenario: In a read-only timeline with enough lanes to scroll, start a vertical swipe directly on a key mark. The timeline refuses the edit, but the mark still has touch-action none, so the browser cannot scroll the lanes with that swipe. Starting the same swipe on the track beside the mark scrolls normally. Disabled marks retain the same restriction.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: touch-action ignores the timeline hold state
- confidence: sure

## RTL graph lanes reserve label space for value ticks drawn inside the plot
- where: packages/ui/src/components/Timeline/Timeline.module.css:135 (graph lane label)
- scenario: In the RTL setup covered by Timeline.graphLabels.test.tsx, use a numeric track whose name fits the normal column with less than 32 px to spare. Switching to Graph truncates that name because the graph rule adds 32 px of inline-end padding even though LaneGraph puts the value labels inside the plot in RTL.
- evidence: read
- severity: low
- fix:
- size: line
- cause: graph label padding ignores value-axis placement
- confidence: sure

## Timeline stories overflow narrow Forge previews
- where: packages/ui/src/components/Timeline/Timeline.stories.module.css:2 (.frame)
- scenario: Set the Forge preview to a 400 px viewport and open Dope. Its frame remains 640 px wide, putting the right end of the ruler and lanes outside the visible preview until the user scrolls horizontally. The fixed-height frame can still exercise vertical lane scrolling while fitting the preview width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: uncapped fixed frame width
- confidence: sure

## Pressing an empty lane discards the selection mapping for a pending edit
- where: packages/ui/src/components/Timeline/Timeline.tsx:190 (Timeline)
- scenario: Drag the first of three keys past the last one in a controlled track list whose owner saves onChange and applies it after an asynchronous operation. Before the new array arrives, press empty space on any lane while no segment is selected. The unconditional dropSegment call clears the pending edit in useKeyAndSegment. The committed key index now highlights the old last key, and the eventual array replacement can clear the selection when that index no longer names that old key. The timeline should keep the dragged key selected through the change.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/keySelection.ts
- size: function
- cause: empty-lane deselection clears pending key edit state
- confidence: sure

## A dope-sheet drag ghost shifts right in a default content-box host
- where: packages/ui/src/components/Timeline/Timeline.module.css:105 (.keyGhost, .eventGhost)
- scenario: Use Timeline in a host with the browser's default box sizing. Drag a key to snap onto another row's marker. The ghost's horizontal margin subtracts half the handle width, but its 1 px border adds 2 px to that width, putting its center 1 px right of the snap time. Its vertical translation already uses the full border box, so there is no corresponding vertical shift.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ghost centering excludes its border
- confidence: sure

## Switching modes leaves a drag running on a row that uses marks in both modes
- where: packages/ui/src/components/Timeline/Timeline.tsx:153 (Timeline)
- scenario: Start dragging a footstep event in the Dope story and switch the Graph control with a keyboard or second pointer before releasing the first pointer. The event lane stays mounted with its mark renderer, so the drag stays live and release commits. TimelineProps documents mode changes among the actions that cancel a drag. A numeric sampled row does cancel for the same switch because its mark renderer stops drawing.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/useTrackEdits.ts
- size: function
- cause: drag liveness tracks renderer changes without tracking mode changes
- confidence: likely

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx

<!-- done: 7 findings, files read: 4 -->
