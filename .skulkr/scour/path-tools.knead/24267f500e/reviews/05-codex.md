## Handle snapping ignores the half of the alignment line on the other handle’s side
- where: packages/path-tools/src/handleSnap/handleSnap.ts:54 (handleSnapSource)
- scenario: Disable step snapping, put the other handle at (10, 0) around anchor (0, 0), and drag an independent handle to (20, 1). The handle stays off the horizontal line because the source offers only the ray at π. The advertised line snap should also align the dragged handle when it approaches from the positive-x side.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/handleSnap/handleSnap.test.ts
- size: function
- cause: undirected line represented by one angle candidate
- confidence: sure

## Replacing the open path through the Draw mode target emits a duplicate final notification
- where: packages/path-tools/src/host/createPathEditHost.ts:85 (createPathEditHost)
- scenario: With Draw’s mode-backed host editing path A, call setEditingId('B'). Its target uses enterModeOn, which exits to normal and then enters path-edit on B, notifying registry subscribers on both transitions. The host compares the initial and final mode IDs, sees that both are path-edit, and emits again even though subscribers already received the final B state.
- evidence: read
- severity: low
- fix: packages/path-tools/src/host/createPathEditHost.test.ts
- size: function
- cause: final mode identity used as a proxy for whether a notification occurred
- confidence: sure

## Selecting only an ineligible node lets Knead edit unrelated artwork
- where: packages/path-tools/src/knead/kneadTargets.ts:31 (kneadTargets)
- scenario: Select only a non-outline image, leave an ordinary path underneath it unselected, and drag Knead over that path. No selected targets survive the path and text checks, so the action falls back to the entire scene and edits the unselected path. The repository’s October 31 ruling in docs/TODO.md limits Knead to the selection whenever there is one.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/knead/knead.test.ts
- size: line
- cause: fallback keyed to eligible target count instead of selection presence
- confidence: sure

## Knead pushes paths outside its cursor ring under nonuniform zoom
- where: packages/path-tools/src/knead/knead.ts:66 (worldRadius)
- scenario: Set the view’s x scale to 2 and y scale to 1, with a 40-pixel brush. An anchor 30 world units horizontally from the brush center sits 60 pixels from the pointer on-screen. Knead still moves it because pxReach supplies a 40-world-unit radius on both axes. The visible ring has a 40-pixel radius and the anchor sits outside it.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/knead/knead.test.ts
- size: function
- cause: circular screen brush reduced to its largest world-space extent
- confidence: sure

## Adjusting one Knead setting erases mid-stroke changes to the other
- where: packages/path-tools/src/knead/knead.ts:165 (kneadAction replay)
- scenario: Start a stroke with a small brush and enlarge it midway. Then change only Strength in the last-operation panel. The original first dabs used the small radius, but replay uses the final radius for every recorded dab, so the strength edit can also enlarge the affected area at the start of the stroke.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/knead/knead.replay.test.tsx
- size: function
- cause: recorded dabs omit their resolved settings
- confidence: sure

## Knead can finish with the brush over text and never convert it
- where: packages/path-tools/src/knead/knead.ts:90 (strokeFrom dab)
- scenario: Make the final pointer move from just outside the brush’s reach of a text box to just inside it, then release without another move. The only conversion check for that move uses the previous point, and release commits without checking the destination. The text stays live even though the brush reached its drawn box, contrary to the behavior specified in docs/TODO.md.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/knead/knead.text.test.ts
- size: function
- cause: text contact tested only at the preceding sample
- confidence: sure

## Changing the editable predicate leaves path-edit subscribers stale
- where: packages/path-tools/src/host/usePathEditMode.ts:24 (usePathEditMode)
- scenario: Mount the hook on path A with editable returning true and subscribe to pathEdit. Rerender with a predicate that rejects A. After commit editingId() returns null, but the subscription never fires, so a consumer such as a memoized canvas using that stable host as a redraw source can retain the old chrome until another event invalidates it.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/host/createPathEditHost.ts, packages/path-tools/src/host/usePathEditMode.test.ts
- size: function
- cause: committed predicate changes bypass store notification
- confidence: sure

## Custom handle angle steps can miss the nearest wrapped multiple
- where: packages/path-tools/src/handleSnap/handleSnap.ts:59 (handleSnapSource)
- scenario: Use an angle step equivalent to 100°, a 20° reach, and disable opposite snapping. At 179° the source only yields 100°, 200°, and 300°. The resolver rejects all three, although −200° points at 160°, only 19° from the handle. A multiple within the configured reach is missed near the atan2 boundary.
- evidence: read
- severity: low
- fix: packages/path-tools/src/handleSnap/handleSnap.test.ts
- size: function
- cause: local angle-step candidates generated before circular normalization
- confidence: sure

## The package reference points readers to a draw preset core does not export
- where: packages/path-tools/src/index.ts:3 (package documentation)
- scenario: Follow the reference’s instruction to put `presets.draw` beside the path-tools preset using core’s preset namespace. Core does not export `draw`. The working README example imports that namespace from `@weasel-js/editing/presets`.
- evidence: read
- severity: low
- fix: packages/path-tools/src/index.ts
- size: line
- cause: stale package attribution in the usage example
- confidence: sure

## Files read
packages/path-tools/src/handleSnap/handleSnap.ts
packages/path-tools/src/host/createPathEditHost.ts
packages/path-tools/src/host/usePathEditMode.ts
packages/path-tools/src/icons.gen.ts
packages/path-tools/src/icons.table.ts
packages/path-tools/src/index.ts
packages/path-tools/src/kitSettings.ts
packages/path-tools/src/knead/knead.ts
packages/path-tools/src/knead/kneadTargets.ts
<!-- done: 9 findings, files read: 9 -->
