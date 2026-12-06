## ShortcutSheet merges every shortcut it can't format into one chip, and a row with only such shortcuts shows neither keys nor "No key"
- where: packages/ui/src/components/ShortcutSheet/ShortcutSheet.tsx:31 (distinctChips), :49 (Row)
- scenario: `formatShortcutParts` can return null for a shortcut it cannot write. `keyNames` in sheetRows.ts:17 guards against that (`parts ? … : []`), so the case is expected. `distinctChips` keys each chip by `JSON.stringify(parts)`, so every null shortcut gets the id `"null"` and all but the first are dropped as duplicates. `Row` checks `row.shortcuts.length === 0` before deduplicating, so a row whose only shortcuts are unformattable gets one chip that draws nothing, never the "No key" placeholder. Its keys cell is empty. Expected: skip shortcuts that don't format, and show "No key" when no chip is left.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ShortcutSheet/ShortcutSheet.tsx
- size: function
- cause: null format result used as a dedup key; emptiness checked before filtering
- confidence: likely

## SpanSegments writes `--span-fill: NaN` for a span whose `fill` is NaN
- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:13 (place)
- scenario: A span with `fill: NaN` (e.g. progress computed as 0/0 before any work is counted) goes through `Math.min(1, Math.max(0, NaN))`, which is NaN, and `.toFixed(4)` gives `"NaN"`. That makes the `.played > .segment` clip-path `calc` invalid, so the clip is dropped and the segment draws fully filled where it should draw empty. Expected: treat a NaN fill as 0 (or as the default 1), as the clamp is meant to.
- evidence: read
- severity: low
- size: line
- cause: clamp doesn't handle NaN
- confidence: likely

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

<!-- done: 2 findings, files read: 25 -->
