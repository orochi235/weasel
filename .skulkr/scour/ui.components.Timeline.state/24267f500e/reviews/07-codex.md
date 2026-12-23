## Reordering equal-time event crossings can silently redirect selection
- where: packages/ui/src/components/Timeline/timelineState.ts:162 (trackReading)
- scenario: Select the first of two event crossings at 500 ms with distinct callbacks, then externally swap them. Their times produce the same reading, so the held index now points at the other crossing and the next drag moves that crossing. The selection should be dropped when its crossing changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equal-time events are fingerprinted by time alone
- confidence: sure

## Reusing a nested track object can swap fold state between its occurrences
- where: packages/ui/src/components/Timeline/lanes.ts:88 (foldsOf)
- scenario: Render the same nested track object twice, then expand only its first occurrence. The next build reads the second occurrence's fold from the WeakMap for the first occurrence and assigns the other fold to the second. The second lane opens instead of the one clicked.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fold history keys occurrences by object identity
- confidence: sure

## Replacing a dragged key in place can commit the drag to its replacement
- where: packages/ui/src/components/Timeline/keyPart.ts:43 (copyIn)
- scenario: Start dragging the middle key on a three-key lane, then have the owner replace just that key with a different key at the same index. The track and sibling counts stay the same. With neither the original nor the last written key present, the fallback still returns the index, so release can change the replacement instead of canceling the removed key's drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: positional fallback accepts mismatched replacement entries
- confidence: sure

## Graph edits lose the index when an unchanged entry shares the edited key object
- where: packages/ui/src/components/Timeline/useLaneGraphEdits.ts:31 (changedKey)
- scenario: Build a numeric track with the same keyframe object in two slots at a cut and another key later. Nudge one of the two slots vertically with the keyboard. The layer replaces that slot, but the other slot still contributes the old object to the set, so changedKey returns null and the nudge never reaches the owner.
- evidence: read
- severity: low
- fix:
- size: function
- cause: set difference discards entry multiplicity
- confidence: sure

## Moving over a zero-width time window can retime a key to the window origin
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:57 (useKeyDrag)
- scenario: A controlled window has from and to both at 500 ms while a lane contains a key at 800 ms, or the window collapses to that point during its drag. Once pointer travel exceeds half a pixel, the code only disables snapping, and the constant slider mapping commits 500 ms even though that window cannot resolve a new time from pointer movement.
- evidence: read
- severity: low
- fix:
- size: line
- cause: degenerate span disables snapping but still resolves an edit
- confidence: likely

## An easing drag can undo an external reorder of keys at a cut
- where: packages/ui/src/components/Timeline/keyPart.ts:69 (write)
- scenario: Start dragging the easing handle for the first of two equal-time keys, with an earlier key so the incoming segment has positive length. While the drag is active have the owner swap the equal-time keys while preserving their objects. The part finds the intended key by identity, then uses its press-time index as home even though the patch changes only easing. Committing can swap the keys back and change which value wins at the cut.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a patch without a time change still supplies the original index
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

<!-- done: 6 findings, files read: 11 -->
