## Adding on the rail can overwrite the color pick it just committed
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:120 (GradientStops)
- scenario: Use a controlled editor whose onInput previews on the artwork and whose onChange schedules the committed editor value, as a caller applying commits on a microtask can do. Change the first stop in a picker that is still open, then press the bare rail. canInsert finishes the picker into a temporary base that it discards. The slider issues its add in the same call stack, and insert starts from the old rendered stops after the picker has already closed. Its second commit restores the old color and samples the old ramp. Both commits should survive.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/useTrackEdit.ts
- size: function
- cause: preflight discards the committed base
- confidence: sure

## An unreadable stop changes insertion in spans with two readable colors
- where: packages/ui/src/components/GradientEditor/stopColors.ts:23 (addedStopColor)
- scenario: Use red at 0, blue at 0.5 and var(--accent) at 1. Insert at 0.25. The displayed span is a red-blue blend at that position, but the new stop takes red and creates a flat red segment. The unreadable stop only affects the blue-to-accent span, so the new stop should take the displayed blend in the readable span.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback applies to the whole ramp
- confidence: sure

## Implicit stops can get another stop’s offset
- where: packages/ui/src/components/GradientEditor/useStopSelection.ts:8 (stopOffsets)
- scenario: The paint package's placedStops test documents that placement sorts its output. With red at 0, an implicit stop, green at 0.8 and white at 0.1 in storage order, placement puts the implicit stop at 0.4 and returns white before it. The editor indexes that sorted result by the implicit stop's original index, giving it 0.1. The handle, numeric field and add midpoint should use 0.4.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sorted placements indexed by storage position
- confidence: sure

## The unreadable-color fallback can never choose an implicit stop
- where: packages/ui/src/components/GradientEditor/stopColors.ts:24 (addedStopColor)
- scenario: Use red at 0, var(--accent) at an implicit offset and blue at 1. This combines the documented implicit placement and CSS color inputs. Add near 0.5, where the variable stop is drawn. The nearest-stop search compares against the raw nonfinite offset and skips var(--accent), even when it is the closest stop. The added stop should preserve that variable.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useStopSelection.ts
- size: line
- cause: nearest distance uses raw offsets
- confidence: sure

## A delayed removal can overwrite a newer controlled selection
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:57 (useFocusAfterCommit)
- scenario: With three stops and controlled selection on the middle one, request removal of the first stop via its context menu. Before the caller supplies the shorter list, select the last stop from the shared artwork selection without moving DOM focus. The pending removal still lands on the middle stop and reports its new index, replacing the caller's newer selection. It should preserve the last stop and remap that stop to index 1.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: pending selection tracks focus events alone
- confidence: sure

## Color-only matching can focus the wrong stop after rounding and sorting
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:27 (correspondingStops)
- scenario: Start with opaque red at 0 and 0.608, then add a red stop at 0.304 with the Add stop button. The caller rounds offsets to hundredths and sorts by position. The unchanged stop at 0 matches exactly, but the two remaining red stops are paired by list order, so the new stop maps to 0.61 and the editor focuses the old endpoint. The added stop is the one at 0.30.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: greedy color matching ignores position
- confidence: sure

## A stop press can start editing a different owner after a prop change
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:265 (GradientStopTrack)
- scenario: Press a stop without moving it. While the pointer is down, change owner to another gradient with the same stop count, then move and release the pointer. Only Slider has an open edit at the owner change. The gradient's edit opens on the first changed offset, by which time its callbacks and stop list belong to the new owner. The old press should end on the owner change and leave the replacement untouched.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/useTrackEdit.ts
- size: function
- cause: press lifetime is independent of owner
- confidence: sure

## A pending stop removal can land on a different owner
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:96 (GradientStops)
- scenario: Focus and delete the middle stop of a red-green-blue gradient while the caller leaves the original value rendered. Then switch owner in place to a two-stop red-blue gradient without shifting focus. The pending removal matches its expected stops and reports and focuses a selection on the new owner. The new owner's selection should be independent of the old removal.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
- size: function
- cause: pending landing has no owner
- confidence: sure

## Files read

packages/ui/src/components/GradientEditor/GradientEditor.module.css
packages/ui/src/components/GradientEditor/GradientEditor.stories.tsx
packages/ui/src/components/GradientEditor/GradientEditor.tsx
packages/ui/src/components/GradientEditor/GradientHandles.stories.module.css
packages/ui/src/components/GradientEditor/GradientHandles.stories.tsx
packages/ui/src/components/GradientEditor/GradientHandles.tsx
packages/ui/src/components/GradientEditor/GradientStops.module.css
packages/ui/src/components/GradientEditor/GradientStops.tsx
packages/ui/src/components/GradientEditor/StopEditor.tsx
packages/ui/src/components/GradientEditor/blendSpaces.tsx
packages/ui/src/components/GradientEditor/handleOverlay.module.css
packages/ui/src/components/GradientEditor/handleOverlay.tsx
packages/ui/src/components/GradientEditor/index.ts
packages/ui/src/components/GradientEditor/stopColors.ts
packages/ui/src/components/GradientEditor/stopParts.ts
packages/ui/src/components/GradientEditor/stopTrack.module.css
packages/ui/src/components/GradientEditor/stopTrack.tsx
packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
packages/ui/src/components/GradientEditor/useStopSelection.ts
packages/ui/src/components/GradientEditor/useTrackEdit.ts

<!-- done: 8 findings, files read: 20 -->
