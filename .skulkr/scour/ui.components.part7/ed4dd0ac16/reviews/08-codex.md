## A stale empty store cannot clear colors written by a peer
- where: packages/ui/src/components/RecentColors/recentColors.ts:155 (createRecentColorsStore)
- scenario: Open two stores on an empty key without subscribing the second. Record red in the first and immediately call clear on the second. The second compares the requested empty list with its stale empty snapshot and skips the write. Its next get catches up and returns red, although clear should have removed it.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: clear compares against an unrefreshed snapshot
- confidence: sure

## A smaller recent-colors view truncates a larger peer's history
- where: packages/ui/src/components/RecentColors/recentColors.ts:154 (createRecentColorsStore)
- scenario: Share a storage key between a 12-color picker and a compact picker configured for 3. After the first collects 12 colors, a single new color from the compact picker saves only 3 entries. The larger picker loses its history instead of retaining its 12 entries while the compact view shows 3.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: per-store display limit also bounds the persisted list
- confidence: sure

## A cross-tab write can discard colors held after a failed save
- where: packages/ui/src/components/RecentColors/recentColors.ts:144 (onStorage)
- scenario: Tab A has a subscribed picker, records red during a failed localStorage write, and keeps it in memory. Tab B subsequently saves blue successfully. A's storage listener replaces its whole list with the stored list, silently losing red despite its in-memory fallback.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: cross-tab refresh bypasses the unsaved-state guard
- confidence: sure

## Passing localStorage explicitly disables cross-tab refresh
- where: packages/ui/src/components/RecentColors/recentColors.ts:146 (createRecentColorsStore)
- scenario: Construct a subscribed store with storage set to window.localStorage and a custom key. A second tab writes that key. The first tab's displayed list stays stale because the storage listener is installed only when the prop is omitted.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: event eligibility depends on option spelling
- confidence: sure

## A resize handle jumps when its orientation changes during a drag
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:109 (ResizeHandle)
- scenario: A responsive splitter starts a vertical-handle drag at client (600, 200), then changes to a horizontal handle when its layout reflows. The next sample at (601, 201) subtracts the old X origin from the new Y coordinate and drives the size toward its minimum. The drag should preserve its coordinate basis or cancel on the axis change.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: live axis compared with an origin captured on a different axis
- confidence: sure

## Reorder handles announce shortcuts they cannot perform
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:74 (ReorderHandle)
- scenario: Render a handle with only onPointerDown, or disable one with a hold reason so it remains focusable. Assistive technology still exposes Alt+ArrowUp and Alt+ArrowDown as commands for that handle, even though it has no key handler.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: unconditional shortcut metadata
- confidence: sure

## A ruler misses mark changes made by independently rendered children
- where: packages/ui/src/components/Ruler/Ruler.tsx:143 (Ruler)
- scenario: A child component moves a labeled RulerMark using its own state while the ruler and the label keep their sizes. The resize callback never fires and the parent layout effect never runs, so the mark can overlap a visible tick while a tick at its previous position stays hidden.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: label positions and additions are observed only through resize or parent render
- confidence: sure

## An outer ruler's look also styles the ticks of a nested ruler
- where: packages/ui/src/components/Ruler/Ruler.module.css:23 (notch and line rules)
- scenario: Put a line-look Ruler inside a notch-look Ruler, using the supported arbitrary children. The inner ticks match both looks, gaining the outer ruler's bottom positioning, fixed height, and background as well as their own top border. The inner labels also pick up the notch look's absolute positioning and centering.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: descendant look selectors cross the nested ruler boundary
- confidence: sure

## Sequence accepts caption and layout options that grids silently ignore
- where: packages/ui/src/components/Sequence/Sequence.tsx:12 (SequenceProps)
- scenario: Pass across together with caption=false or layout="strip". The public type accepts those options but the grid path always draws both sets of headings and uses its own layout. The grid variant should exclude the list-only options so a reusable caller cannot accidentally pass them.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: list-only options sit in the common props
- confidence: sure

## The scale bar can exceed its documented maximum with caller-supplied lengths
- where: packages/ui/src/components/ScaleBar/ScaleBar.tsx:14 (ScaleBarProps)
- scenario: Increase the OwnLengths story zoom to 4000 while retaining its shortest candidate of 1/16 inch and the default 140px maximum. The quantity helper selects the shortest candidate when none fit, so the displayed bar is 250px. The component describes the limit as a maximum and omits the fallback from its contract.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: component documentation omits the no-fit behavior
- confidence: sure

## ReorderHandle leaves the forwarded ref populated on React 18
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:67 (ReorderHandle)
- scenario: Give a React 18 ReorderHandle an object ref and unmount its row. React calls the ref callback with null. The callback clears the internal ref, returns early, and leaves the caller's ref pointing at the detached button.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: forwarded ref cleanup assumes React 19 ref cleanup semantics
- confidence: sure

## Recent-colors peer state accumulates for every key ever opened
- where: packages/ui/src/components/RecentColors/recentColors.ts:83 (peersFor)
- scenario: Use a provider with a separate localStorage key per document and switch through documents. Even stores that never record or whose keys are subsequently deleted leave a version counter and emitter in the page's Map after the providers unmount. The long-lived storage object keeps the map alive and nothing removes keys.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: storage-key peer cache has no eviction or release
- confidence: sure

## Shortcut path searches can return the opposite stroke order
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:73 (rowMatches)
- scenario: A keymap called Loupe opens with V and binds 2. Search for `2 ▸ V`. The displayed path check fails, but the fallback finds both chords in any order and returns the row for V then 2. The explicit path separator should require the supplied order.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: the chord fallback discards path separators and matches strokes as an unordered set
- confidence: sure

## Searching for a plus-key leader can absorb the separator into that key
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:59 (queryChords)
- scenario: On Windows, bind a keymap named Zoom to Ctrl+Plus and a command within it to 2. Searching for `Ctrl++ ▸ 2` should find the command by its actual strokes. The displayed-path check contains Zoom instead of the leader's key and the chord parser collapses the space after the second plus, so it tries to match a key named `+▸`.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: whitespace around a literal plus is normalized as if it were a chord joiner
- confidence: sure

## A sidebar fold reversal can keep running the previous animation
- where: packages/ui/src/components/SidebarPanel/foldEase.ts:74 (useFoldEase)
- scenario: Supply an easeFold callback that animates closes but deliberately skips animation on open. Reopen halfway through a close. The callback starts nothing, but the first animation still makes target.active true, so the body continues collapsing and then snaps open. The documented no-animation open should complete immediately.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: an earlier run's activity is mistaken for a newly started fold
- confidence: sure

## An icon-only sidebar title can leave its fold button unnamed
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.tsx:101 (SidebarPanel)
- scenario: Supply a decorative icon with aria-hidden as the title of a collapsible panel. The title is a React element, so the fallback label is skipped. The title and disclosure mark contribute no accessible name, and the fold button exposes only its role and expanded state.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: arbitrary ReactNode titles lack a caller-provided accessible name
- confidence: sure

## The resize stories report pane dimensions their flex layouts cannot hold
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.stories.tsx:55 (BottomDrawer)
- scenario: Focus the bottom drawer separator and press End. State and aria-valuenow go to 200px, but the 240px column must also fit the drawer's padding, the separator, and the content area's padding. The drawer is a shrinkable flex item, so its actual content height can fall below the displayed value. The side-by-side story similarly shrinks its 600px sidebar in a narrow preview.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ResizeHandle/ResizeHandle.stories.module.css
- size: function
- cause: demo bounds ignore available flex space and pane padding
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
<!-- done: 17 findings, files read: 49 -->
