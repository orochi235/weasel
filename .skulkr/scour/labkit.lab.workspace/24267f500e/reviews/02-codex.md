## Floating panels spill outside narrow workspaces
- where: packages/labkit/src/lab/Workspace.less:55 (.lk-panel-tile--floating)
- scenario: Undock a floating panel in a 240px-wide workspace → its fixed 260px width plus borders exceeds the inset layer, placing part of the panel outside the workspace instead of fitting the available width.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: fixed width without a container-relative cap
- confidence: sure

## A trial ID can collide with an undocked panel’s tile ID
- where: packages/labkit/src/lab/Workspace.tsx:113 (Workspace)
- scenario: Supply a trial ID `lk-panel-inspector` and undock a tile panel keyed `inspector` → both become the same grid node ID. `useTileSync` classifies that ID as a panel, and `commitOrder` also filters it out, so the trial cannot remain an independent tile.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/workspaceStore.ts, packages/labkit/src/lab/tileChrome.tsx
- size: design
- cause: trial and panel IDs share an unescaped namespace
- confidence: sure

## Moving an unkeyed child with stable tile IDs resets the child’s state
- where: packages/labkit/src/lab/Workspace.tsx:100 (Workspace)
- scenario: Render two unkeyed editor children with IDs `a` and `b`, type into the second editor, then remove `a` and its child → `b` keeps its grid ID, but its child’s key from `Children.toArray` changes from `.1` to `.0`. React replaces that editor under the surviving tile and loses its local state.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: generated React keys track array positions instead of tile IDs
- confidence: sure

## Content can start scrolling without triggering the lab fit warning
- where: packages/labkit/src/lab/fitCheck.ts:128 (useLabFitWarning)
- scenario: Let a constrained lab pass its initial fit check, then expand content in its body until the shell scrolls while the watched elements all keep their dimensions → no ResizeObserver notification schedules another fit check. A persistent scrollbar goes unreported.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: observing box sizes alone misses changes in scroll extents
- confidence: sure

## The Lab menu creates action rows for header dropdowns without a command
- where: packages/labkit/src/lab/labMenus.ts:53 (itemSections)
- scenario: Add a header contribution with `item.kind: 'menu'` and open the Lab menu → the generated row references `lab.item.<id>`, which LabCommands deliberately skips for dropdowns. The generated action cannot open the dropdown or invoke any of its choices.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: menu generation and command registration classify header items differently
- confidence: sure

## A built-in menu key collision disconnects declared rows from their values
- where: packages/labkit/src/lab/labMenus.ts:95 (merged)
- scenario: Declare a checkbox at `view.zoom` while built-in zoom is enabled and supply `values['view.zoom'] = true` → merging moves the checkbox to `view.zoom~1`, but LabMenuBar forwards values and onChange unchanged. The checkbox displays the wrong value and emits the renamed path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabMenuBar.tsx
- size: function
- cause: schema collision keys are renamed without remapping value paths
- confidence: sure

## An unreadable record with a long unbroken label can overflow its notice
- where: packages/labkit/src/lab/UnreadableRecords.tsx:21 (Rows)
- scenario: Open a narrow lab with an unreadable snapshot named by a long hash → the text span shrinks, but the hash cannot wrap and paints across the adjacent Discard control or causes horizontal scrolling. The notice should keep its text and action readable at the available width.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/Lab.less
- size: line
- cause: shrinking flex text without a rule for breaking long tokens
- confidence: sure

## A presentation can replace another lab’s saved trials
- where: packages/labkit/src/lab/labProps.ts:147 (LabBaseProps.present)
- scenario: Store an ordinary lab under `editor:present`, then open a different lab with `storageKey="editor"` and `present` on the same adapter → both use the same records. With no matching seed fingerprint, `seedPresentedTrial` clears the loaded trials and writes its presentation trial, violating the prop’s stated storage isolation.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/openLab.ts, packages/labkit/src/lab/Lab.tsx
- size: design
- cause: derived presentation key collides with unrestricted caller keys
- confidence: sure

## Overflow on a visible axis can be hidden from the fit diagnostic
- where: packages/labkit/src/lab/fitCheck.ts:57 (clips)
- scenario: Give a fixed-height wrapper `overflow-x: clip; overflow-y: visible` and put a taller child inside it → the child extends below the shell’s client box and contributes to vertical scroll, but the fit diagnostic skips it because the wrapper clips horizontally. The warning loses the element responsible for the vertical overflow.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: clipping on either axis prunes descendants on both axes
- confidence: sure

## Loupe warning deduplication retains custom preset IDs after unmount
- where: packages/labkit/src/lab/labChromeAll.ts:58 (warnDropped)
- scenario: In a dev app that mounts labs with per-document loupe presets and matching legacy overlay contributions, cycle through documents with distinct preset IDs → every ID is added to the module-wide set and stays after the lab unmounts. The retained set can grow for the life of the page.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: unbounded module-scope warning deduplication
- confidence: sure

## Files read

packages/labkit/src/lab/UnreadableRecords.tsx
packages/labkit/src/lab/Workspace.less
packages/labkit/src/lab/Workspace.stories.less
packages/labkit/src/lab/Workspace.stories.tsx
packages/labkit/src/lab/Workspace.tsx
packages/labkit/src/lab/bare.ts
packages/labkit/src/lab/fitCheck.ts
packages/labkit/src/lab/index.ts
packages/labkit/src/lab/keyClaims.ts
packages/labkit/src/lab/labAmbient.ts
packages/labkit/src/lab/labBody.ts
packages/labkit/src/lab/labChords.ts
packages/labkit/src/lab/labChromeAll.ts
packages/labkit/src/lab/labContextMenus.ts
packages/labkit/src/lab/labMenus.ts
packages/labkit/src/lab/labModes.ts
packages/labkit/src/lab/labProps.ts
packages/labkit/src/lab/nebula.ts

<!-- done: 10 findings, files read: 18 -->
