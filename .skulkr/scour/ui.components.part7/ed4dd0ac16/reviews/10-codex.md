## Clearing a stale empty recent-color store leaves the persisted list intact
- where: packages/ui/src/components/RecentColors/recentColors.ts:155 (createRecentColorsStore)
- scenario: Create two stores on an empty key. Record red in one, then call clear on the other before subscribing or calling get. Its local list is still empty, so the equality shortcut skips the write and red remains persisted.
- evidence: read
- severity: medium
- size: function
- cause: persistence deduplicates against a stale snapshot
- confidence: sure

## A storage event overwrites recent colors kept after a failed write
- where: packages/ui/src/components/RecentColors/recentColors.ts:142 (onStorage)
- scenario: A subscribed store records a color while storage is out of quota. Another tab clears the key, and the resulting storage event replaces the in-memory list with an empty list, discarding the unsaved color despite the session fallback.
- evidence: read
- severity: low
- size: line
- cause: storage-event synchronization bypasses the unsaved guard
- confidence: sure

## Explicit localStorage skips cross-tab recent-color updates
- where: packages/ui/src/components/RecentColors/recentColors.ts:146 (createRecentColorsStore)
- scenario: Pass { storage: window.localStorage } and subscribe. Another tab records a color under the same key. The first tab keeps showing its old list because it never attaches the storage listener that the default store attaches for the same Storage object.
- evidence: read
- severity: low
- size: line
- cause: storage event subscription depends on option presence
- confidence: sure

## Reorder handles advertise keyboard shortcuts they do not handle
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:74 (ReorderHandle)
- scenario: Render a pointer-only handle without onNudge. It announces Alt+Up and Alt+Down even though neither shortcut can reorder the item through this handle.
- evidence: read
- severity: low
- size: line
- cause: unconditional shortcut metadata
- confidence: sure

## Switching splitter orientation mid-drag jumps the pane
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:100 (ResizeHandle)
- scenario: A responsive layout changes a vertical splitter to horizontal during a drag started at (500, 200). The next sample at the same point computes 200 minus 500, jumping to the minimum in the sidebar story's range instead of preserving size.
- evidence: read
- severity: low
- size: function
- cause: drag origin and current point use different axes
- confidence: sure

## A mark mounted by a child can overlap an existing ruler label
- where: packages/ui/src/components/Ruler/Ruler.tsx:147 (Ruler)
- scenario: A stateful child adds a labeled RulerMark directly over an existing tick after mount. The ruler itself does not render and its currently observed labels retain their sizes, so the new label is neither observed nor included in thinning. Both labels stay visible until an unrelated resize or render.
- evidence: read
- severity: medium
- size: function
- cause: observation tracks existing label dimensions only
- confidence: sure

## Sequence transfers cell state between objects that share a label
- where: packages/ui/src/components/Sequence/Sequence.tsx:33 (stepKeysFor)
- scenario: Use a values sweep of two different layer objects both named Rectangle, with a live control inside each cell. Remove the first object. The second takes the first cell's occurrence key and inherits its local control state.
- evidence: read
- severity: medium
- size: design
- cause: object identity reduced to label occurrence
- confidence: sure

## Shortcut search accepts reversed strokes of a leader sequence
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:73 (rowMatches)
- scenario: For a shortcut with leader V then Z, search Z ▸ V. The displayed-path check fails correctly, but the fallback drops the separator and matches the two strokes in either order, returning a shortcut that cannot be invoked with the queried sequence.
- evidence: read
- severity: low
- size: function
- cause: path queries fall through to unordered stroke matching
- confidence: sure

## A sidebar reversal that starts no animation keeps running the old fold
- where: packages/ui/src/components/SidebarPanel/foldEase.ts:76 (useFoldEase)
- scenario: Start an animated collapse, then reopen before it completes. Supply an easeFold callback that animates collapses and returns immediately for opens. The old target stays active, so the panel continues closing and snaps open once the old run stops, despite the documented immediate fold when the callback starts nothing.
- evidence: read
- severity: medium
- size: function
- cause: any active run counts as a newly started transition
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

<!-- done: 9 findings, files read: 49 -->
