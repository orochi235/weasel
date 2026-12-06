## Sequence can type a missing column value as present
- where: packages/ui/src/components/Sequence/Sequence.tsx:97 (Sequence)
- scenario: A caller supplies a conditionally enabled `across` of type `Sweep<string> | undefined` and a renderer that calls `column.toUpperCase()`. The props permit the absent sweep with a string column type, but the list path passes undefined and the renderer throws. The props should require a second sweep whenever the renderer requires a second value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Sequence/Sequence.tsx
- size: design
- cause: optional second sweep paired with an unconditional generic column type
- confidence: sure

## Sequence transfers cell state between steps with equal labels
- where: packages/ui/src/components/Sequence/Sequence.tsx:90 (Sequence)
- scenario: A sweep of records has two distinct steps labeled "Draft". A user edits an uncontrolled field in the first cell, then the caller removes that step. The remaining Draft inherits the first cell's React key and its edited field state. The same aliasing affects grid axes. Each surviving step should keep its own state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Sequence/Sequence.tsx, packages/ui/src/repeatKeys.ts
- size: design
- cause: display label and occurrence ordinal used as step identity
- confidence: sure

## Wide Sequence grids spill outside their container
- where: packages/ui/src/components/Sequence/Sequence.module.css:46 (.grid)
- scenario: The Hue by lightness story at 12 hues has 12 columns with 40 px swatches plus heading and border spacing. In a phone-width container the table exceeds the available width and pushes overflow into the page or gets clipped by a containing panel. The grid should keep its columns reachable within the component.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Sequence/Sequence.module.css, packages/ui/src/components/Sequence/Sequence.tsx
- size: function
- cause: intrinsic table width without a local scroll container
- confidence: likely

## Shortcut search drops the plus key from macOS glyph queries
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:32 (queryKeys)
- scenario: Bind Zoom In to Cmd and the plus key, and search for the displayed `⌘+`. The parser strips the plus as if it were an unfinished separator and matches every Command shortcut. The same query should require both the Command and plus keys.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ShortcutSheet/sheetRows.ts
- size: function
- cause: trailing separator rule also applied to compact modifier glyph notation
- confidence: sure

## Shortcut search misses the alternate spelling of the sheet's own binding
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:18 (keyNames)
- scenario: Open the sheet on a US layout using Shift+? and search for `?`. The actual key binding accepts both `/` and `?`, but matching formats only the first alternative, so the Keyboard shortcuts row disappears. Searching for a key the binding accepts should find that row.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ShortcutSheet/sheetRows.ts
- size: function
- cause: the display formatter chooses the first key alias
- confidence: sure

## Shortcut search rejects a displayed keymap sequence pasted into search
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:19 (keyNames)
- scenario: A shortcut displays a leader label and separator, such as Loupe ▸ 2, plus the leader's key chips. Pasting the displayed sequence into the search box requires every token to match a key, including Loupe and ▸, so its row disappears. The displayed sequence should find its row.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ShortcutSheet/sheetRows.ts
- size: function
- cause: query matching ignores displayed leader labels and separators
- confidence: sure

## Rows with several bindings can push their own shortcut chips out of view
- where: packages/ui/src/components/ShortcutSheet/ShortcutSheet.module.css:100 (.keys)
- scenario: A command has Ctrl+Shift+E, Ctrl+Alt+E, and Ctrl+F10 as separate bindings on a phone-width sheet. The shortcut group keeps its full single-row width and the adjacent label shrinks toward zero. The excess chips overflow the scroll pane horizontally. The command name and its bindings should stay readable by wrapping within the sheet.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ShortcutSheet/ShortcutSheet.module.css
- size: function
- cause: nonshrinking key group with no wrapping
- confidence: likely

## The ShortcutSheet story registers an opener that cannot receive its keystroke
- where: packages/ui/src/components/ShortcutSheet/ShortcutSheet.stories.tsx:45 (Demo)
- scenario: In the Closed story, press Shift+/ before opening the sheet with the button. The story registers the command in ActionsProvider but mounts no dispatcher to consume the key, so it stays closed. The command demonstrated in the story should be callable by its binding.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ShortcutSheet/ShortcutSheet.stories.tsx
- size: function
- cause: command registration without a keyboard dispatcher in the story
- confidence: likely

## A null SidebarPanel title creates an unnamed disclosure button
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.tsx:76 (SidebarPanel)
- scenario: Pass `collapsible` and `title={name ?? null}` while a title loads. The disclosure mark supplies no name and the Contents fallback only handles undefined, so the button has no accessible name. Null and empty titles should receive an accessible fallback.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SidebarPanel/SidebarPanel.tsx
- size: line
- cause: title fallback tests only undefined
- confidence: sure

## SidebarPanel's disabled scope leaves its header actions enabled
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.tsx:98 (SidebarPanel)
- scenario: A caller sets `disabled` on a panel and supplies a kit Button in its actions slot that writes a property. Body controls become disabled while the header button still invokes its action. The panel's disabled scope should cover controls supplied in its header slots as well.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SidebarPanel/SidebarPanel.tsx
- size: function
- cause: control scope wraps only the panel body
- confidence: sure

## The Closeable and WithActions SidebarPanel stories show a Hide button that does nothing
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.stories.tsx:28 (Closeable, WithActions)
- scenario: Click Hide panel in either story. Both pass an empty onHide callback, so the panel remains visible. The examples should drive the hidden state from the callback to demonstrate that control.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SidebarPanel/SidebarPanel.stories.tsx
- size: function
- cause: empty hide callbacks in interactive stories
- confidence: sure

## Short SpanStrip segments paint beyond their own duration
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:37 (.segment)
- scenario: A 200 px strip renders a 1 ms span in a 1,000 ms window. Its nominal width is 0.2 px, but its border box cannot be narrower than its two horizontal paddings. Its tint and played fill can paint several pixels beyond its end, even when its seam is still positioned correctly. A zero-length span can also paint a colored sliver. The geometry of the tint and fill should stay within the time interval.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: function
- cause: horizontal padding applied to the timed box
- confidence: sure

## SpanStrip loses the label of a span that began before the visible window
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:65 (.segment[data-open] > .label)
- scenario: A span labeled Review runs from 0 to 90 minutes, and a 300 px strip shows the window from 60 to 120 minutes. The colored segment remains visible for 150 px, but its label begins 300 px left of the strip and is clipped away in both layers. The visible portion should retain its label when it has room.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css, packages/ui/src/components/SpanStrip/SpanSegments.tsx
- size: function
- cause: label origin anchored to an offscreen segment start
- confidence: sure

## A long SpanStrips lead can collapse all timeline columns
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:118 (.stack)
- scenario: A lane uses an unbroken 100-character task name in a 320 px pane. The max-content lead column gets its full width and the flexible time column can shrink to zero. The lead's overflow rule clips only within its oversized column. Long names should be truncated before they consume the track.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: line
- cause: unconstrained max-content lead column
- confidence: sure

## SpanStrip mounts each custom segment component twice
- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:48 (SpanPlayed)
- scenario: Supply a custom content component with an explicit HTML id and a mount effect that subscribes to task progress. The base and played layers both render the component, so the document gets duplicate ids and two subscriptions per span. Inert blocks interaction but still mounts React children. The played treatment should keep one live content instance.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanSegments.tsx, packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: design
- cause: visual overlay duplicates the live React subtree
- confidence: sure

## Repeated SpanStrip ids can transfer custom content state to a different span
- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:35 (spanKeys)
- scenario: A scrolling run displays two retry spans with the same id and custom stateful content. Dropping the first retry gives the second its earlier key, so React reuses the first instance's state. The second retry should retain its own content state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanSegments.tsx, packages/ui/src/components/SpanStrip/spanLayout.ts
- size: design
- cause: occurrence ordinal used to distinguish repeated span identities
- confidence: sure

## SpanStrip omits real seams near the end of a strip
- where: packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)
- scenario: A span ends at 9,991 ms of a 10,000 ms window in a 2,000 px strip, leaving 1.8 px before the end. Its seam is never rendered because the end fraction exceeds 0.999. An interior boundary should have a seam while a boundary exactly at the outer edge can omit it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/SpanMarks.tsx
- size: line
- cause: fixed fractional cutoff substituted for the window endpoint
- confidence: sure

## SpanStrip's Seekable story ignores edits to its playhead prop
- where: packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx:60 (Seeking)
- scenario: Change the story's `at` control from 700,000 to 900,000 while Seekable is mounted. Its playhead stays at the old value because props.at only initializes local state, which always overrides the incoming prop. The displayed story should reflect playhead edits from the control as well as direct seeks.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx
- size: function
- cause: controlled story arg shadowed by local state
- confidence: sure

## Files read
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
packages/ui/src/components/SidebarPanel/index.ts
packages/ui/src/components/SpanStrip/SpanMarks.tsx
packages/ui/src/components/SpanStrip/SpanSegments.tsx
packages/ui/src/components/SpanStrip/SpanStrip.module.css
packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx
<!-- done: 18 findings, files read: 25 -->
