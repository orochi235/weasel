## Replacing the dragged track can redirect the edit onto a different track
- where: packages/ui/src/components/Timeline/keyPart.ts:38 (copyIn)
- scenario: Start dragging a key on an unlabeled sampled track, then replace that track from outside with another unlabeled sampled track with the same key count and keep the sibling count fixed. Neither the original track nor its keys are present, but the fallback treats the replacement as a copy and writes to its key at the old index. The removed key's edit should end without changing the replacement.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: copy detection checks only kind, label, and list lengths
- confidence: sure

## A past edit can mask a later external reorder of the selected track
- where: packages/ui/src/components/Timeline/timelineState.ts:63 (readsOwn)
- scenario: Move the second key of a two-key track past the first, moving selection to index zero, then undo externally and select index zero on the restored track. Redo externally and index zero now names the other key. The track reading matches the timeline's last sent list, so the old selection survives the external edit instead of being dropped.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the last sent snapshot stays eligible indefinitely
- confidence: sure

## Reordering simultaneous events can silently change which event is selected
- where: packages/ui/src/components/Timeline/timelineState.ts:159 (trackReading)
- scenario: Select the first of two event crossings at 500 ms with different callbacks, then swap the crossings externally. The reading still contains the same two timestamps and selection follows the index to the other event instead of clearing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: event readings omit event identity at shared times
- confidence: sure

## Folding an ancestor can transfer a descendant's expansion to its sibling
- where: packages/ui/src/components/Timeline/lanes.ts:87 (foldsOf)
- scenario: Expand a parent with two child timelines named Clip and expand only the second Clip. Collapse the parent, swap the two children while it is closed, and reopen it. The snapshot of visible rows taken while closed has no fold for either child, so ordinal assignment reopens the current second child instead of the original expanded child.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: design
- cause: fold history is discarded for hidden descendants while their expansion flags survive
- confidence: sure

## The ruler for an endless timeline can end before a finite nested repeat finishes
- where: packages/ui/src/components/Timeline/lanes.ts:160 (rulerExtent)
- scenario: In a timeline with duration Infinity, put a child at 1000 ms that plays a 1000 ms sequence three times. Its nested span ends at 4000 ms, but the extent calculation only visits the first pass's keys and ends at 2000 ms. The remaining finite passes cannot be reached through the ruler.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback ruler extent visits key positions without accounting for finite nested run ends
- confidence: sure

## A queued key editor callback can publish an edit after its timeline unmounts
- where: packages/ui/src/components/Timeline/TimelineInspector.tsx:46 (edit)
- scenario: A consumer's key editor schedules a delayed commit, then the timeline unmounts before the callback runs. The latest ref still contains the last tracks and unheld state, the key identity still matches, and the retained apply callback can publish the obsolete track list to the consumer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: delayed inspector writes have no mounted check
- confidence: sure

## Duplicate-time key readings can equate distinct scalar values
- where: packages/ui/src/components/Timeline/timelineState.ts:176 (valueReading)
- scenario: On a sampled track using a custom interpolator for number and string values, select the first of two simultaneous keys with values 1 and "1", then swap them externally. Both values stringify to the same reading and the selection silently changes meaning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scalar value readings discard type
- confidence: sure

## Inserting during an existing drag still invokes the key seed callback
- where: packages/ui/src/components/Timeline/useTrackEdits.ts:135 (useTrackEdits, lane.insert)
- scenario: With one key held, use another pointer to double-click an empty sampled lane. Insert calls the consumer's seed function before apply discovers the active edit and refuses the insertion. A seed that reserves an ID or performs other work is called for an edit the timeline already knows it cannot take.
- evidence: read
- severity: low
- fix:
- size: line
- cause: active edit guard comes after key construction
- confidence: likely

## A completed mark drag retains its press-time track list
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:39 (useKeyDrag)
- scenario: Drag a key, release it, then replace most of the track data while leaving that lane mounted. The lane hides the closed drag but keeps the placed state and its edit handle. The handle closes over the key part, which closes over the original track list. Across several dragged lanes this can pin multiple obsolete snapshots for as long as those lanes stay mounted.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/useTrackEdits.ts
- size: function
- cause: closed drag state and edit metadata retain edit closures
- confidence: likely

## Files read
packages/ui/src/components/Timeline/TimelineInspector.tsx
packages/ui/src/components/Timeline/index.ts
packages/ui/src/components/Timeline/keyPart.ts
packages/ui/src/components/Timeline/keys.ts
packages/ui/src/components/Timeline/lanes.ts
packages/ui/src/components/Timeline/rulerMap.ts
packages/ui/src/components/Timeline/timeScale.ts
packages/ui/src/components/Timeline/timelineState.ts
packages/ui/src/components/Timeline/useKeyDrag.ts
packages/ui/src/components/Timeline/useLaneGraphEdits.ts
packages/ui/src/components/Timeline/useTrackEdits.ts

<!-- done: 9 findings, files read: 11 -->
