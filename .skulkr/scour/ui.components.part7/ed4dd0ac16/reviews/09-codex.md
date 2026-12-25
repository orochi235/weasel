## Clearing an empty snapshot can leave a newer persisted color list intact
- where: packages/ui/src/components/RecentColors/recentColors.ts:121 (createRecentColorsStore)
- scenario: Create two stores on the same empty storage key, leave the first unsubscribed, and record red in the second. Call clear directly on the first without first calling get. Its cached list is still empty, so the equality check skips persistence. Both stores subsequently show red instead of an empty list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/RecentColors/recentColors.ts
- size: function
- cause: persistence gated by stale snapshot equality
- confidence: sure

## A mark mounted by its own child state leaves colliding tick labels visible
- where: packages/ui/src/components/Ruler/Ruler.tsx:149 (Ruler)
- scenario: Put a component inside a fixed-width Ruler that conditionally mounts a labeled RulerMark over a tick after a click. The child alone rerenders and the absolutely positioned mark does not resize the ruler or any watched label. The tick label remains visible under the mark until some unrelated resize or ruler rerender.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Ruler/Ruler.tsx
- size: function
- cause: label observer only tracks elements found on parent render
- confidence: sure

## A nested line ruler inherits notch styling from the outer ruler
- where: packages/ui/src/components/Ruler/Ruler.module.css:28 (notch label selector)
- scenario: Render a line-look ruler as a child of a notch-look ruler. The outer ruler's descendant selectors apply notch height, background and absolute label positioning to the inner ruler's ticks as well. The line rules do not reset those styles, so inner labels float above their lines instead of sitting beside them.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Ruler/Ruler.module.css
- size: function
- cause: look selectors cross nested ruler boundaries
- confidence: sure

## Shortcut search can match a sequence against one keystroke
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:73 (rowMatches)
- scenario: Search for G G in a sheet containing a command bound only to G. Both query chords reuse the same stroke, so the command matches a two-stroke query. Similarly, a shortcut with leader G followed by H matches H G.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ShortcutSheet/sheetRows.ts
- size: function
- cause: unordered stroke matching permits reuse
- confidence: sure

## A cross-tab storage event can erase colors retained after a failed write
- where: packages/ui/src/components/RecentColors/recentColors.ts:144 (onStorage)
- scenario: With the recents picker subscribed, a localStorage write fails and the store retains the newly applied color in memory. Another tab removes that key or clears localStorage. The storage event replaces the local list with an empty list even though unsaved is still true and the promised session fallback should preserve the color.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/RecentColors/recentColors.ts
- size: line
- cause: storage event bypasses unsaved-aware read
- confidence: sure

## Changing a splitter's orientation during a drag mixes pointer axes
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:100 (ResizeHandle)
- scenario: Start dragging a vertical splitter at x=500, y=100. A responsive container changes it to horizontal while the pointer is held. A move to x=501, y=101 now reads the y coordinate against the old x origin, jumping the pane to its minimum instead of tracking a one-pixel move or canceling the gesture.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx
- size: line
- cause: live axis measured against fixed press coordinate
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

<!-- done: 6 findings, files read: 49 -->
