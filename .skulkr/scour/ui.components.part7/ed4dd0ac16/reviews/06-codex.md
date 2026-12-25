## Clearing a stale recents store can leave persisted colors intact
- where: packages/ui/src/components/RecentColors/recentColors.ts:155 (createRecentColorsStore)
- scenario: Create two stores on the same key while empty. Record red in the first, then call clear directly on the unsubscribed second store. Its stale empty list makes set return early, so red remains persisted and visible in the first store.
- evidence: read
- severity: medium
- size: function
- cause: persistence skipped on equality with stale local state
- confidence: sure

## Recents listeners miss cross-tab changes with explicitly supplied localStorage
- where: packages/ui/src/components/RecentColors/recentColors.ts:146 (createRecentColorsStore)
- scenario: Pass window.localStorage explicitly, subscribe, then record a color in another tab using the same key. The first store never installs the storage listener, so subscribers keep seeing the old colors.
- evidence: read
- severity: low
- size: line
- cause: storage listener gated on option omission
- confidence: sure

## A cross-tab storage update can discard colors kept after a failed write
- where: packages/ui/src/components/RecentColors/recentColors.ts:144 (onStorage)
- scenario: A subscribed default store fails to persist a newly applied color because storage is full. Another tab clears storage, delivering a null-key event. The handler replaces the in-memory recents with an empty list, losing the color the store promises to retain for the session.
- evidence: read
- severity: low
- size: function
- cause: storage event bypasses the unsaved-state read guard
- confidence: sure

## Reorder handles advertise keyboard shortcuts they cannot execute
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:74 (ReorderHandle)
- scenario: Render a handle with a drag callback and no onNudge. Its accessible metadata announces Alt+Up and Alt+Down even though it installs no handler for them. A held handle with a reason also advertises these keys despite suppressing its handler.
- evidence: read
- severity: low
- size: line
- cause: unconditional shortcut metadata
- confidence: sure

## Changing splitter orientation mid-drag mixes horizontal and vertical coordinates
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:109 (ResizeHandle)
- scenario: A responsive split switches from side-by-side to stacked while the pointer is held at x=500, y=100. The next sample at y=101 subtracts the captured x=500 from y=101, sending the pane toward its minimum despite only a one-pixel move.
- evidence: read
- severity: low
- size: function
- cause: live axis with a press origin captured on the old axis
- confidence: sure

## Tick labels rendered asynchronously can overlap without being measured
- where: packages/ui/src/components/Ruler/Ruler.tsx:83 (rulerLabels)
- scenario: Supply a stateful tick label that renders null while loading and then renders text. The empty label is excluded from the resize observer. If the ruler and its other labels stay the same size, the loaded label can overlap its neighbor until Ruler itself rerenders.
- evidence: read
- severity: low
- size: function
- cause: empty labels excluded from observation as well as collision checks
- confidence: sure

## Shortcut search matches leader strokes in reverse order
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:73 (rowMatches)
- scenario: A row displays a leader shortcut as G then R. Searching for R G returns that row because both chords exist somewhere in the shortcut, even though performing them in that order does not invoke it.
- evidence: read
- severity: low
- size: function
- cause: unordered stroke predicates
- confidence: sure

## Shortcut search treats alternate spellings of one key as separate keys in a chord
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:29 (keyStrokes)
- scenario: The sheet command declares Shift with slash or question mark as alternate key spellings. Searching for /+? matches it as though the two keys were held together, because both spellings are added to the same stroke set.
- evidence: read
- severity: low
- size: function
- cause: alternative key spellings flattened into a chord
- confidence: sure

## An immediate fold reversal can keep playing the old animation
- where: packages/ui/src/components/SidebarPanel/foldEase.ts:76 (useFoldEase)
- scenario: Supply an EaseFold callback that animates opening and deliberately starts no animation when closing. Close the panel halfway through opening. The old target remains active, so the immediate-close fallback skips settling and the body continues opening before it is eventually removed.
- evidence: read
- severity: medium
- size: function
- cause: target activity cannot distinguish the previous animation from a newly started one
- confidence: sure

## A folding panel drops its accessibility relationship while the body remains mounted
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.tsx:100 (SidebarPanel)
- scenario: Close an animated panel. The header immediately removes aria-controls while the identified body remains in the DOM throughout the animation. The relationship can remain valid until the body is removed.
- evidence: read
- severity: low
- size: line
- cause: aria-controls presence follows collapsed state instead of body mounting
- confidence: sure

## Files read

packages/ui/src/components/RailList/index.ts
packages/ui/src/components/RailList/railClass.ts
packages/ui/src/components/RampSwatch/RampSwatch.module.css
packages/ui/src/components/RampSwatch/RampSwatch.stories.tsx
packages/ui/src/components/RampSwatch/RampSwatch.tsx
packages/ui/src/components/RampSwatch/index.ts
packages/ui/src/components/RecentColors/RecentColorsProvider.tsx
packages/ui/src/components/RecentColors/index.ts
packages/ui/src/components/RecentColors/recentColors.ts
packages/ui/src/components/ReorderHandle/ReorderHandle.module.css
packages/ui/src/components/ReorderHandle/ReorderHandle.tsx
packages/ui/src/components/ResizeHandle/ResizeHandle.module.css
packages/ui/src/components/ResizeHandle/ResizeHandle.stories.module.css
packages/ui/src/components/ResizeHandle/ResizeHandle.stories.tsx
packages/ui/src/components/ResizeHandle/ResizeHandle.tsx
packages/ui/src/components/ResizeHandle/index.ts
packages/ui/src/components/Ruler/Ruler.module.css
packages/ui/src/components/Ruler/Ruler.stories.module.css
packages/ui/src/components/Ruler/Ruler.stories.tsx
packages/ui/src/components/Ruler/Ruler.tsx
packages/ui/src/components/Ruler/index.ts
packages/ui/src/components/Ruler/thinLabels.ts
packages/ui/src/components/Run/index.ts
packages/ui/src/components/Run/run.tsx
packages/ui/src/components/ScaleBar/ScaleBar.module.css
packages/ui/src/components/ScaleBar/ScaleBar.stories.tsx
packages/ui/src/components/ScaleBar/ScaleBar.tsx
packages/ui/src/components/ScaleBar/index.ts
packages/ui/src/components/Sequence/Sequence.module.css
packages/ui/src/components/Sequence/Sequence.stories.module.css
packages/ui/src/components/Sequence/Sequence.stories.tsx
packages/ui/src/components/Sequence/Sequence.tsx
packages/ui/src/components/Sequence/index.ts
packages/ui/src/components/ShortcutSheet/ShortcutSheet.module.css
packages/ui/src/components/ShortcutSheet/ShortcutSheet.stories.tsx
packages/ui/src/components/ShortcutSheet/ShortcutSheet.tsx
packages/ui/src/components/ShortcutSheet/index.ts
packages/ui/src/components/ShortcutSheet/sheetRows.ts
packages/ui/src/components/ShortcutSheet/shortcutSheetCommand.ts
packages/ui/src/components/Sidebar/Sidebar.module.css
packages/ui/src/components/Sidebar/Sidebar.stories.module.css
packages/ui/src/components/Sidebar/Sidebar.stories.tsx
packages/ui/src/components/Sidebar/Sidebar.tsx
packages/ui/src/components/Sidebar/index.ts
packages/ui/src/components/SidebarPanel/SidebarPanel.module.css
packages/ui/src/components/SidebarPanel/SidebarPanel.stories.module.css
packages/ui/src/components/SidebarPanel/SidebarPanel.stories.tsx
packages/ui/src/components/SidebarPanel/SidebarPanel.tsx
packages/ui/src/components/SidebarPanel/foldEase.ts

<!-- done: 10 findings, files read: 49 -->
