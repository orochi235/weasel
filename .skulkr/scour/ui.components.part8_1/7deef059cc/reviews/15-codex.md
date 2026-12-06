## Sequence transfers live cell state between distinct steps with the same caption
- where: packages/ui/src/components/Sequence/Sequence.tsx:90 (Sequence)
- scenario: Render steps 0.1 and 0.2 with a rounded sweep label that returns "0" for both. Toggle a control in the 0.1 cell and rerender with only 0.2. React reuses the first "0" cell, giving 0.2 the state from 0.1 and discarding its own state. Grid rows and columns use the same key scheme.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/sweep.ts
- size: design
- cause: display labels and occurrence positions used as step identity
- confidence: sure

## Wide Sequence grids overflow their container
- where: packages/ui/src/components/Sequence/Sequence.module.css:46 (.grid)
- scenario: Open the Grid story with twelve 40px swatches per row in a 320px-wide pane. The intrinsic table width exceeds the pane before spacing is added, so the page overflows or the pane clips columns. The grid needs a local way to reach every column.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Sequence/Sequence.tsx
- size: function
- cause: intrinsic-width table without an overflow container
- confidence: sure

## Shortcut search drops a plus key written with macOS modifier glyphs
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:32 (queryKeys)
- scenario: Bind Cmd plus the literal plus key on macOS and search for the displayed chord `⌘+`. The query is reduced to `⌘`, so Cmd+Z and other Cmd chords also match. The displayed plus key should constrain the search just as it does for `Cmd++`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text separator rule also applied to glyph chords
- confidence: sure

## Multiple bindings can squeeze a shortcut name out of the sheet
- where: packages/ui/src/components/ShortcutSheet/ShortcutSheet.module.css:100 (.keys)
- scenario: On a narrow viewport show a command with several distinct modifier-heavy shortcuts. The keys stay on one non-shrinking line and the label is allowed to shrink to zero, leaving the user with keycaps and no visible command name. The row should keep the command identifiable and let the bindings fit the available width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed intrinsic key-group width inside a shrinking row
- confidence: sure

## Disabled SidebarPanel still runs header actions
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.tsx:98 (SidebarPanel)
- scenario: Pass disabled and a kit button as actions. The body controls disable, but the header action and built-in Hide button remain active and can mutate or hide the panel. The container's disabled contract covers its contained controls.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hold scope wraps only the body
- confidence: sure

## SidebarPanel's closeable examples show a close button that does nothing
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.stories.tsx:28 (Closeable)
- scenario: Click Hide panel in Closeable or WithActions. Both pass a no-op onHide, so the panel stays visible even though the component requires its caller to unmount it on hide.
- evidence: read
- severity: low
- fix:
- size: function
- cause: close callback ignores the requested state change
- confidence: sure

## Tiny span backgrounds paint beyond the span's time
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:37 (.segment)
- scenario: Render a 1ms span in a 400ms window on a 400px strip with the playhead at the end. Its computed 1px width is smaller than its two padding insets. Even with border-box, the content box floors at zero and the padding expands both painted copies beyond 1px. A zero-duration span can likewise paint a visible bar.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: horizontal padding imposes a minimum painted width
- confidence: sure

## The played layer mounts a second live copy of custom span content
- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:48 (SpanPlayed)
- scenario: Supply a custom span child that registers a document listener on mount or updates its own label when clicked. The inert played copy still mounts and registers its listener, and its local state is separate from the copy that receives clicks. Left of the playhead the visible label can stay stale after interaction. A visual overlay should preserve the one live child's behavior and presentation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: design
- cause: inert blocks DOM interaction but both React subtrees mount
- confidence: sure

## Seekable SpanStrip story ignores changes to the at control
- where: packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx:60 (Seeking)
- scenario: Change the story's at argument after mount. Seeking spreads the new props and then overwrites at with its local state initialized from the original args. The playhead remains at the old value until the user seeks.
- evidence: read
- severity: low
- fix:
- size: function
- cause: prop copied into state only at mount
- confidence: sure

## Sequence accepts callbacks that require a column in a one-axis sequence
- where: packages/ui/src/components/Sequence/Sequence.tsx:13 (SequenceProps)
- scenario: Render a Sequence<number, number> with a numeric sweep and no across prop. The public type permits a child that calls col.toFixed(1), but the one-axis render casts undefined to B and calls it with undefined, causing a render-time exception. The props should tie the required column argument to the presence of a column sweep.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: optional across prop paired with an unconditional generic column type
- confidence: sure

## Shortcut search cannot match a keymap shortcut written as displayed
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:19 (keyNames)
- scenario: Give a Zoom command an Alt+L leader named Loupe and a Ctrl+2 binding. The row displays Loupe ▸ followed by Ctrl and 2 keycaps. Searching "Loupe ▸ Ctrl+2" finds nothing because neither the leader label nor its separator is accepted by the matcher. Searching the undisplayed leader chord works.
- evidence: read
- severity: low
- fix:
- size: function
- cause: search indexes leader keys but ignores the visible leader label and separator
- confidence: sure

## ShortcutSheet story advertises a keyboard opener that cannot fire
- where: packages/ui/src/components/ShortcutSheet/ShortcutSheet.stories.tsx:43 (Demo)
- scenario: Open the Closed story, press Shift+/ to show the dialog, and nothing happens. The story registers the command inside its own ActionsProvider, which installs no input listener, and mounts no dispatcher for that scope. Clicking the demo button opens a sheet that lists the inactive chord.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: command registered without an input dispatcher
- confidence: sure

## A narrow span near the right edge loses its end seam
- where: packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)
- scenario: On a 3000px-wide strip showing 0–10,000ms, place a penultimate span ending at 9,990ms and a final span covering the last 10ms. The internal boundary is about 3px from the right edge, but no seam renders because the normalized endpoint is 0.999. The seam at that interior boundary should remain visible.
- evidence: read
- severity: low
- fix:
- size: line
- cause: normalized cutoff suppresses valid interior boundaries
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
<!-- done: 13 findings, files read: 25 -->
