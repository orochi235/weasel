## Recording a color can leave it behind a more recent write
- where: packages/ui/src/components/RecentColors/recentColors.ts:119 (createRecentColorsStore.set)
- scenario: An unsubscribed store has red at its head. A peer records blue, then the first store records red without calling get first. The merged result can be identical to the stale local snapshot when the limit is one. The equality guard skips the write, so both stores ultimately show blue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compares requested write with stale local snapshot
- confidence: sure

## An unsubscribed store can fail to clear persisted colors
- where: packages/ui/src/components/RecentColors/recentColors.ts:155 (createRecentColorsStore.clear)
- scenario: Create two stores on an empty key. The second records red. Call clear on the first before subscribing or reading it. Its empty snapshot makes clear a no-op and red remains persisted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clear checks the local snapshot without refreshing
- confidence: sure

## Another tab's write can erase recent colors retained after a failed write
- where: packages/ui/src/components/RecentColors/recentColors.ts:142 (createRecentColorsStore.onStorage)
- scenario: A subscribed default store retains a newly applied color after a quota failure. Another tab clears storage, generating a storage event. The handler replaces the in-memory list with the empty persisted list even though the local store explicitly keeps unsaved changes when a peer writes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: storage events bypass unsaved-state handling
- confidence: sure

## Changing the splitter orientation mid-drag mixes pointer coordinates
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:100 (ResizeHandle)
- scenario: Press a vertical splitter at x=500, y=100, then rotate the layout so the splitter becomes horizontal. Moving to x=500, y=110 subtracts the original x from the new y and jumps to the minimum instead of tracking the drag or canceling it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live axis paired with press-time scalar origin
- confidence: sure

## A label that first renders empty can grow over its neighbors without thinning them
- where: packages/ui/src/components/Ruler/Ruler.tsx:151 (Ruler)
- scenario: A tick label is a child component that initially returns null and later renders text from its own state. It is excluded from the watched elements and its update leaves the ruler width and the other labels' sizes alone. The new label can overlap an existing tick until the ruler happens to render again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only labels already containing content are observed
- confidence: sure

## ScaleBar can draw past its documented maximum width
- where: packages/ui/src/components/ScaleBar/ScaleBar.tsx:33 (ScaleBar)
- scenario: Render with zoom 20, maxPx 100 and lengths [10] in the default pixel scope. The quantity helper deliberately falls back to the shortest candidate, so the rule is 200px wide. The component advertises 100px as a hard maximum without exposing that fallback.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: documented maximum omits the shortest-length fallback
- confidence: sure

## A grid silently accepts list-only caption and layout options
- where: packages/ui/src/components/Sequence/Sequence.tsx:12 (SequenceProps)
- scenario: Add an across sweep to a strip with caption={false}. The configuration still typechecks, but the new grid displays row and column captions and discards the strip layout. The grid variant should reject these list-only options.
- evidence: read
- severity: low
- fix:
- size: design
- cause: list presentation props are shared by both variants
- confidence: sure

## Shortcut search accepts leader strokes in reverse order
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:73 (rowMatches)
- scenario: A row has a G leader followed by 2. Search for 2 G and the row matches, even though those keys in that order do not invoke the shortcut. Each query chord independently searches all strokes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: chord matches ignore stroke order
- confidence: sure

## A spelled-out chord cannot be found alongside a multiword keymap name
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:59 (queryChords)
- scenario: On a Mac, a row under the Zoom View keymap shows Zoom View ▸ ⌘2. Search for Zoom View ▸ Cmd+2. The complete path comparison only knows the glyph form, while chord parsing splits Zoom View into two chords and the stroke only knows the whole label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keymap labels and spelled-out chords are matched by incompatible paths
- confidence: sure

## A held reorder handle still displays the grab cursor
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.module.css:19 (disabled cursor rule)
- scenario: Supply a disabled reason. The button stays focusable with aria-disabled and its drag handler is removed. Hover still shows grab and pressing can show grabbing because the default cursor rule only matches native disabled buttons.
- evidence: read
- severity: low
- fix:
- size: line
- cause: disabled cursor selector misses aria-disabled
- confidence: sure

## Reorder handles advertise keyboard commands they cannot perform
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:74 (ReorderHandle)
- scenario: Render a handle with a pointer drag callback but no onNudge. Assistive technology reads Alt+Up and Alt+Down as shortcuts for the handle, but it installs no keyboard handler for either.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional shortcut metadata
- confidence: sure

## The bottom drawer can shrink away from the splitter's reported height
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.stories.module.css:25 (drawer rule)
- scenario: In the 240px-high BottomDrawer story, press End to set the drawer to 200px. The content's vertical padding, the divider and drawer padding compete for that fixed height. The drawer remains a shrinkable flex item, so the browser can make it shorter than the 200px value shown by the story and separator.
- evidence: read
- severity: low
- fix:
- size: line
- cause: controlled height is treated as a shrinkable flex basis
- confidence: likely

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
<!-- done: 12 findings, files read: 49 -->
