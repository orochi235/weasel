## Sequence accepts a required column value without a column sweep
- where: packages/ui/src/components/Sequence/Sequence.tsx:13 (SequenceProps)
- scenario: Pass a single sweep and a renderer explicitly typed `(row: number, col: string) => col.toUpperCase()`. Type inference accepts the renderer, then rendering throws because the second argument is undefined.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: optional column sweep paired with an unconditional column type
- confidence: sure

## Editing a Sequence caption can reset the corresponding cell
- where: packages/ui/src/components/Sequence/Sequence.tsx:90 (Sequence)
- scenario: Interact with a stateful cell in a values sweep, then update the sweep's formatter to switch units or language while retaining the values. The cell remounts and loses its state. Grid cells also remount when either axis label changes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: React keys derived from presentation labels
- confidence: sure

## A capped Sequence grid can omit a whole column that fits
- where: packages/ui/src/components/Sequence/Sequence.tsx:42 (gridSteps)
- scenario: Four row steps and four column steps with cap 12 render just 3 × 3 cells. Keeping a fourth column with the three retained rows would fit all 12 cells.
- evidence: read
- severity: low
- fix:
- size: function
- cause: both axes rounded down to the square root
- confidence: sure

## Shortcut search drops the plus key from a displayed Mac chord
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:32 (queryKeys)
- scenario: Search for `⌘+` as displayed for Command plus the plus key. The parser removes the trailing plus and the results include all Command shortcuts, including Command Z.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trailing separator heuristic also applied to symbol chords
- confidence: sure

## Shortcut rows can clip keycaps and squeeze the action name out
- where: packages/ui/src/components/ShortcutSheet/ShortcutSheet.module.css:100 (.keys)
- scenario: On a narrow phone, open a sheet with a command offering several bindings or a long keymap path. The keycaps remain in a non-shrinking, non-wrapping row, leaving the label little or zero width and putting rightmost keys outside the horizontally clipped body.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: non-wrapping shortcut group inside constrained dialog
- confidence: likely

## The ShortcutSheet story advertises an opener its demo cannot dispatch
- where: packages/ui/src/components/ShortcutSheet/ShortcutSheet.stories.tsx:43 (Demo)
- scenario: Start the Closed story or close the Open story, then press Shift+/ outside a text field. The displayed command has a binding but the sheet stays closed. The demo mounts an ActionsProvider, whose implementation only registers actions, without an input dispatcher.
- evidence: read
- severity: low
- fix:
- size: function
- cause: action registration without input dispatch
- confidence: sure

## Shortcut search misses the visible keymap path
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:38 (rowMatches)
- scenario: A command named “Zoom in” displays “Loupe ▸ 2.” Searching for the displayed path returns no match. The search requires every token to be a key and indexes neither the leader label nor the displayed path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: query index omits rendered leader labels
- confidence: sure

## A null or empty SidebarPanel title leaves the fold button unnamed
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.tsx:76 (SidebarPanel)
- scenario: Render a collapsible panel with `title={null}` or an empty string, for example while its label loads. The button contains only an assistive-technology-hidden disclosure mark and receives no fallback name. Omitting the title gives it the “Contents” name.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback only checks undefined
- confidence: sure

## SidebarPanel stories show Hide buttons that do nothing
- where: packages/ui/src/components/SidebarPanel/SidebarPanel.stories.tsx:28 (Closeable)
- scenario: Click Hide panel in Closeable or WithActions. Each passes a no-op onHide so the panel stays in place, despite the stories showing a working fold button alongside it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stub hide callback without story state
- confidence: sure

## SpanStrip mounts custom content twice
- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:48 (SpanPlayed)
- scenario: A span renders custom content with a mount effect or explicit IDs. Both the base and played layers mount that React content, even before playback enters the span. Inert prevents interaction but the second component still runs effects and duplicates IDs in the document.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: played overlay mounts the live React subtree
- confidence: sure

## Short spans paint wider than their duration
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:37 (.segment)
- scenario: On a 300-pixel timeline, a one-percent segment should occupy 3 pixels. Its border box cannot become narrower than both horizontal paddings combined, so the tint and played fill can overpaint adjacent short segments. With a zero-duration segment the same padding can paint a band where there is no interval.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: horizontal padding on the time-proportional painted box
- confidence: sure

## SpanStrip end seams disappear before reaching the end
- where: packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)
- scenario: On a 2,000-pixel timeline, a span ends at 999 of 1,000 ms and another short span follows it. There is a visible boundary two pixels from the right edge but the seam is hidden.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed fractional cutoff before the strip edge
- confidence: sure

## SpanStrip can choose nearly invisible text on a played fill
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:82 (.played > .segment)
- scenario: Play a span whose color is `oklch(56.35% 0 0)` with no explicit ink. The computed ink is around `oklch(50% 0 0)`, a gray close to the fill, instead of black or white.
- evidence: read
- severity: low
- fix:
- size: line
- cause: continuous clamp in the lightness threshold
- confidence: sure

## The seekable SpanStrip story ignores changes to its at argument
- where: packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx:60 (Seeking)
- scenario: Change the at argument after the story mounts. The playhead remains at its old position because the local state was initialized only on mount and always overrides the argument.
- evidence: read
- severity: low
- fix:
- size: function
- cause: argument copied into state only on mount
- confidence: sure

## Sequence grids can extend beyond their container with no local scroll
- where: packages/ui/src/components/Sequence/Sequence.module.css:43 (.grid)
- scenario: View the hue grid story with 12 columns in a 320-pixel panel. The swatches alone need 480 pixels before labels or spacing, so the table exceeds the available width and a clipping panel makes the last columns inaccessible. The list strip has an internal scroll path but the grid has none.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Sequence/Sequence.tsx
- size: function
- cause: intrinsic-width table without an overflow container
- confidence: sure

## A long stack lead can collapse the entire timeline column
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:118 (.stack)
- scenario: Show a span stack in a narrow dock with one long task name as its lead. The first column reserves the lead's full unwrapped max-content width, leaving zero width for every row's strip and ruler. The lead's own overflow rule does not constrain the grid column.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbounded max-content lead column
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
<!-- done: 15 findings, files read: 25 -->
