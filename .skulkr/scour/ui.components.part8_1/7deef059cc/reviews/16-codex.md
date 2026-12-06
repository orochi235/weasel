## A one-axis Sequence can pass undefined to a callback typed to receive a value
- where: packages/ui/src/components/Sequence/Sequence.tsx:97 (Sequence)
- scenario: Render <Sequence<number, string>> without across and use the second callback argument as a string, such as calling toUpperCase(). The props accept the call, but rendering throws because the second argument is undefined. The callback type should require across for that signature or account for its absence.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: optional axis with a required callback value
- confidence: sure

## Sequence cells lose local state when their captions change
- where: packages/ui/src/components/Sequence/Sequence.tsx:90 (Sequence)
- scenario: Render a sweep of the same numeric values with a label callback that switches between units or languages. After editing an uncontrolled input in a cell, change the labels. The label-derived keys remount the cells and discard their input, although the steps have not changed. Grid rows and columns use the same key strategy.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: display labels used as step identity
- confidence: sure

## A Sequence grid can overflow its container without a local scroll area
- where: packages/ui/src/components/Sequence/Sequence.module.css:46 (.grid)
- scenario: Render the Grid story at its 12-hue setting in a 320px panel. The swatches alone require 480px, and the table adds headings and spacing. The table spills past the panel, where an overflow-hidden ancestor can cut off columns. The grid should keep every column reachable within a narrow host.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Sequence/Sequence.tsx
- size: function
- cause: intrinsic-width table without a scroll container
- confidence: sure

## The ShortcutSheet story displays an opening shortcut that cannot open the sheet
- where: packages/ui/src/components/ShortcutSheet/ShortcutSheet.stories.tsx:41 (Demo)
- scenario: Open the Closed story and press Shift+/ outside a text field. The action is registered and appears when the sheet is opened by its button, but the story mounts only an ActionsProvider and no dispatcher to deliver keyboard gestures to that provider. The advertised command should open the demo sheet.
- evidence: read
- severity: low
- fix:
- size: function
- cause: action registered without keyboard dispatch
- confidence: sure

## Searching for the displayed Mac shortcut ⌘+ also finds unrelated Command shortcuts
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:32 (queryKeys)
- scenario: On macOS with Zoom In bound to Command+Plus and Undo bound to Command+Z, search for ⌘+. The trailing-plus handling reduces the query to ⌘, so Undo is returned as well. Here the plus is the actual key in the glyph spelling and should constrain the results.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ShortcutSheet/sheetRows.test.ts
- size: function
- cause: text separator rule applied to glyph notation
- confidence: sure

## Shortcut search can combine keys from different strokes into a nonexistent chord
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:19 (keyNames)
- scenario: A row has an Alt+L leader followed by Ctrl+2. Search for Ctrl+L. The row matches because Ctrl and L occur somewhere in the sequence, although there is no Ctrl+L stroke. A chord query should match keys belonging to the same stroke.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ShortcutSheet/sheetRows.test.ts
- size: function
- cause: leader and terminal strokes flattened into a single set
- confidence: sure

## Multiple shortcut chips can push the command name out of the row
- where: packages/ui/src/components/ShortcutSheet/ShortcutSheet.module.css:100 (.keys)
- scenario: Open the sheet in a 320px viewport for a command with four ordinary modified bindings, such as Ctrl+Shift plus four different letters. All chips sit in a non-shrinking horizontal row. They can consume the entire available width, collapsing the clipped label to zero and sending chips into horizontal overflow. The name and bindings should remain readable in the same row.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unwrapped, non-shrinking chip group
- confidence: sure

## SidebarPanel disabled leaves its header actions enabled
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.tsx:97 (SidebarPanel)
- scenario: Pass disabled to a SidebarPanel with a kit Button in actions and an onHide handler. Controls in the body are disabled, but the header Button and Hide panel still fire. The container's DisableableProps contract says disabled applies to everything inside it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disabled scope wraps only the body
- confidence: sure

## SidebarPanel's Closeable and WithActions stories offer a hide button that does nothing
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.stories.tsx:28 (Closeable)
- scenario: Click Hide panel in Closeable or WithActions. Both wire onHide to an empty callback, so they leave the panel mounted. These stories expose a working-looking control without showing the caller-managed removal required by SidebarPanel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no-op hide callbacks
- confidence: sure

## A collapsible SidebarPanel can have an unnamed toggle when the title is empty
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.tsx:76 (SidebarPanel)
- scenario: Set collapsible with title={null}, for example when a conditional title is suppressed. The button contains the aria-hidden disclosure mark and no accessible text, and the Contents fallback only covers undefined. It should have a name in either case.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback only covers undefined
- confidence: sure

## Short spans are painted wider than their time interval
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:37 (.segment)
- scenario: On a 400px strip showing 400ms, render a completed 1ms span. Its computed width is about 1px, but the two 6px paddings impose a 12px minimum border box even with border-box sizing. Both its tint and its fully played fill can cover time belonging to the next span, while the seam still marks the 1ms boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label padding sets the minimum width of the painted box
- confidence: sure

## A visible span can lose its label when the window starts inside it
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:65 (.segment[data-open] > .label)
- scenario: Show window 50–150ms for a span from 0 to 100ms in a 400px strip. The span still occupies the left half of the strip, but its open label box begins about 200px offscreen. A short label such as Review is clipped away completely despite the visible span having ample room.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanSegments.tsx
- size: function
- cause: label starts at the unclipped time coordinate
- confidence: sure

## A narrow RTL open span's label grows toward the wrong end of the strip
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:64 (.segment[data-open] > .label)
- scenario: In a dir=rtl host, show a 4ms open span starting 4ms into a 400ms window with a long label. The timeline still maps time to physical left. The oversized block label follows RTL block alignment within its narrow containing box and overflows to the physical left, where the strip clips it. Its available space is calculated toward the physical right, where the label is meant to extend.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: physical timeline positioning combined with direction-dependent block alignment
- confidence: sure

## Span marks omit real endpoints near the right edge
- where: packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)
- scenario: Show a 10,000ms window with a span ending at 9,990ms and another starting there. The first endpoint is at 0.999, so its seam is suppressed despite lying inside the strip. On a 2,000px track this is a distinct location 2px before the end.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed fraction tolerance discards interior endpoints
- confidence: sure

## The played overlay mounts a second live instance of custom span content
- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:48 (SpanPlayed)
- scenario: Supply custom content that subscribes to progress in an effect or registers a command when it mounts. SpanSegments mounts it once and SpanPlayed mounts it again, even at at=0. Inert prevents interaction in the overlay's DOM, but both effects run and both instances can register with the host. The played layer should reproduce the visuals without a second live copy of the supplied component.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: design
- cause: arbitrary React content mounted in two trees
- confidence: sure

## The Failed SpanStrip story draws the failed stage fully filled
- where: packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx:24 (Failed)
- scenario: Open Failed. The playhead is at the sum of all four durations and the failed span has the default fill of 1, so its entire scheduled length is painted. The example says the span stopped short, but supplies no partial progress.
- evidence: read
- severity: low
- fix:
- size: line
- cause: failed state set without a partial fill
- confidence: sure

## The Seekable SpanStrip story ignores changes to its at argument
- where: packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx:60 (Seeking)
- scenario: After the Seekable story is mounted, change its at argument while keeping the same story instance. The playhead stays at the old local state because props.at is only used as the initial useState value. The story's at argument should drive the displayed value when it is changed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incoming position copied into state only on mount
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
<!-- done: 17 findings, files read: 25 -->
