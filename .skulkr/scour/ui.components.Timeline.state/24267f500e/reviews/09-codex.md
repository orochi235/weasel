## A same-size replacement can receive a drag for a deleted key
- where: packages/ui/src/components/Timeline/keyPart.ts:38 (copyIn)
- scenario: Start dragging the 200 ms key in a track with keys at 100 and 200 ms. During the drag, the owner replaces the second key with a new 300 ms key, leaving the track label and list lengths unchanged. The next drag write falls back to index 1 and moves the new key, even though the owner kept the first key by reference and the dragged key is gone.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/keyPart.ts
- size: function
- cause: copy fallback checks list lengths without checking key identity or content
- confidence: sure

## A controlled key selection can reappear after its row is folded
- where: packages/ui/src/components/Timeline/timelineState.ts:101 (selectKey)
- scenario: Pass a controlled key selection inside an expanded nested timeline and keep the selection prop unchanged when the component reports null. Folding calls selectKey(null), which clears the pin, but the next render still reads the controlled key and creates a fresh pin. The selection survives the fold instead of being dropped as useFolds specifies.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: function
- cause: clearing the pin does not suppress a still-given selection
- confidence: sure

## A later external edit can revive a previously sent track reading and leave selection on the wrong key
- where: packages/ui/src/components/Timeline/timelineState.ts:65 (readsOwn)
- scenario: Use Timeline to insert a key, then clear selection. The owner appends a key before the now-unselected track's other keys, and the user selects one of those other keys at its new index. Undo the owner's insertion externally. The track now reads like the last Timeline edit, so the selection survives at the same index and jumps to its neighbor, even though the Timeline never sent this undo.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: design
- cause: last sent reading remains eligible to authorize changes indefinitely
- confidence: sure

## Completing an old key editor after Timeline unmounts still writes tracks
- where: packages/ui/src/components/Timeline/TimelineInspector.tsx:46 (edit)
- scenario: A custom key editor starts an asynchronous value selection and retains its commit callback. The owner switches animations and unmounts that Timeline before the selection resolves. Calling the retained callback still finds the key in the last committed tracks and runs the old Timeline's onChange with its old track list. A closed Timeline should no longer publish an edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/TimelineInspector.tsx
- size: function
- cause: late-commit guard has no mount lifetime check
- confidence: sure

## An easing-only drag can reorder keys that share a time
- where: packages/ui/src/components/Timeline/keyPart.ts:69 (keyPart.write)
- scenario: Start dragging the easing handle for the second key in a list, at 200 ms. The owner inserts another 200 ms key immediately before it while preserving the dragged key object. The part correctly finds the dragged key at index 2, but the easing write restores it to its press index 1 because the time is unchanged and both positions sort. This reverses the owner's order and changes which value wins at 200 ms even though only easing was edited.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/keyPart.ts
- size: line
- cause: press-index restoration runs on patches that do not edit time
- confidence: sure

## Swapping two simultaneous event crossings leaves selection on the other crossing
- where: packages/ui/src/components/Timeline/timelineState.ts:163 (trackReading)
- scenario: Select the first of two event crossings at 500 ms whose callbacks fire different events. The owner reverses their order when it rebuilds the track. The reading stays the same and the selected index now points to the other event. An external reorder that changes which crossing the index names should clear selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: function
- cause: event track reading omits identity and callback at equal times
- confidence: sure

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

<!-- done: 6 findings, files read: 11 -->
