## Replacing the dragged key can make the drag overwrite its replacement
- where: packages/ui/src/components/Timeline/keyPart.ts:43 (copyIn)
- scenario: Start dragging the middle key of a three-key track. While the drag is open, an external update replaces that key with a different one at the same index, keeping the track label and list lengths. The old key is absent, but the copy fallback returns the slot even though its content differs from the pressed key and no preview has been written. The next drag input moves the replacement. The edit should end when its original key disappears.
- evidence: read
- severity: medium
- size: function
- cause: copy fallback accepts an unmatched index
- confidence: sure

## A graph value drag can reorder tied keys after a sibling is inserted
- where: packages/ui/src/components/Timeline/keyPart.ts:69 (keyPart.write)
- scenario: A track starts with A and B at 500 ms, in that order. Grab B on the graph, then have the owner insert a key at 100 ms while retaining A and B. A vertical move finds B at index 2 but uses its press index 1 as home, so it writes B before A at 500 ms and changes which key wins the tie. A value-only move should retain B's current order.
- evidence: read
- severity: medium
- size: function
- cause: press index reused after concurrent insertion
- confidence: sure

## Reusing a nested track object can close an expanded occurrence on rebuild
- where: packages/ui/src/components/Timeline/lanes.ts:103 (foldsIn)
- scenario: Put the same labeled TimelineTrack object in two sibling slots and expand its first occurrence. The first build gives the two occurrences distinct folds, but foldsOf retains only the second fold in its WeakMap. On the next build the first occurrence takes the second fold and the second takes the first fold, moving expansion to the wrong slot.
- evidence: read
- severity: medium
- size: function
- cause: one stored fold per shared track object
- confidence: sure

## An inspector callback can edit a key after its lane has been folded away
- where: packages/ui/src/components/Timeline/TimelineInspector.tsx:46 (edit)
- scenario: A custom key editor starts a debounced or asynchronous value commit for a selected key inside an expanded timeline. Fold that timeline before the commit runs. Timeline.tsx clears the selection and hides the editor, but the retained callback still finds the original key at its old index and applies the edit. A folded-away key should be ineligible for inspector edits.
- evidence: read
- severity: medium
- size: function
- cause: delayed edit validates key identity without checking current inspector selection
- confidence: sure

## Swapping two same-shaped lanes silently retargets the selection
- where: packages/ui/src/components/Timeline/timelineState.ts:73 (useKeyAndSegment)
- scenario: Select a key on the first of two unlabeled, callback-driven sampled tracks whose keys are both at 0 and 500 ms. Reorder the two existing track objects from outside the Timeline. Their track readings match, since the callbacks and unique-time values contribute nothing. The selection stays on slot zero and Delete removes the other track's key. The old selection should be dropped when its lane is replaced.
- evidence: read
- severity: medium
- size: design
- cause: positional selection pin conflates distinct tracks with the same reading
- confidence: sure

## Graph commits cannot identify an edited keyframe shared by two entries
- where: packages/ui/src/components/Timeline/useLaneGraphEdits.ts:32 (changedKey)
- scenario: Build a numeric lane with the same keyframe object in two slots at 500 ms, then nudge one of those marks vertically in graph mode. The keyframe layer replaces only the edited occurrence, so the original object remains in the resulting list and the set difference finds no removed key. onLayerCommit drops the edit. The selected occurrence should receive the new value.
- evidence: read
- severity: low
- size: function
- cause: set comparison discards occurrence counts
- confidence: sure

## A drag can jump to a shared key on a different lane after its first preview
- where: packages/ui/src/components/Timeline/keyPart.ts:47 (find)
- scenario: Two callback-driven tracks reuse a keyframe object from the same key list. Drag that key on the second track and have the owner echo the preview, then independently replace the edited track object while preserving its preview keys. The pressed track and last written track are gone, so the search finds the old shared key on the first track before it looks for the written key on the second. Further drag input edits the first track. The drag should keep following its preview occurrence.
- evidence: read
- severity: medium
- size: function
- cause: global search for original entry outranks the written entry at the active path
- confidence: sure

## Rejecting a committed move after live previews can lose the original selection
- where: packages/ui/src/components/Timeline/timelineState.ts:106 (selectKey)
- scenario: Drag key index 0 past index 1, with onInput echoing the reordered tracks and onChange rejecting the commit by restoring the press-time tracks. The saved fallback comes from the latest preview's inspected index and track reading. The restored press-time track matches neither the fallback nor the sent commit, so the selection is dropped. The selection should return to the key's press-time index when the owner restores that track.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/useTrackEdits.ts
- size: design
- cause: pending selection records preview as the pre-edit state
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

<!-- done: 8 findings, files read: 11 -->
