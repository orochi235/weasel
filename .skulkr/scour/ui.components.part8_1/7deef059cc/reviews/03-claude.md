## Shortcut search matches only a key's first spelling, so `?` never finds the sheet's own Shift+/ binding
- where: packages/ui/src/components/ShortcutSheet/sheetRows.ts:15 (keyNames)
- scenario: `SHORTCUT_SHEET_KEY` is `{ key: ['/', '?'], mods: { shift: true } }`. `keyNames` builds a row's names through `formatShortcutParts`, which goes through `keyLegendsFromShortcut` and keeps only `key[0]` (`/`). A user types `?` in the sheet's search, which is how a US user knows the key. The query keys are `['?']`, the row's names are `{⇧, /, shift}`, so "Keyboard shortcuts" does not show up. The same happens with `[`/`{` and any other multi-spelling key. Every spelling a binding lists should be searchable.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ShortcutSheet/sheetRows.ts
- size: function
- cause: search names built from the drawn chip only
- confidence: sure

## A filled span with a NaN `fill` draws fully filled instead of empty
- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:14 (place)
- scenario: `span.fill` comes out NaN, for example a progress ratio `done / total` with `total = 0`. `Math.min(1, Math.max(0, NaN))` is NaN, so `--span-fill` is set to `"NaN"`. `.played > .segment`'s `clip-path: inset(0 calc((1 - NaN) * 100%) 0 0)` is invalid at computed-value time, so it falls back to `none` and the span shows 100% filled. It should clamp to 0, or treat NaN like an absent fill.
- evidence: read
- severity: low
- size: line
- cause: clamp passes NaN through
- confidence: likely

## A strip-layout Sequence scrolls but cannot be reached by keyboard when its cells hold nothing focusable
- where: packages/ui/src/components/Sequence/Sequence.tsx:92 (Sequence), packages/ui/src/components/Sequence/Sequence.module.css:19
- scenario: `layout="strip"` with cells that are only display (the Digits story's spans). The `<ol>` gets `overflow-x: auto` but no `tabIndex`, so a keyboard user on a browser that doesn't auto-focus scrollers (Safari) can't scroll to cells past the edge. ShortcutSheet settles the same question the other way: its scroll region takes `tabIndex={0}` "so a keyboard can scroll a list that holds nothing focusable".
- evidence: read
- severity: low
- size: line
- cause: scroll container not focusable
- confidence: likely

## Playhead and seam lines are off by their centering margin in a right-to-left page
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:91 (.seam), packages/ui/src/components/SpanStrip/SpanStrip.module.css:102 (.playhead), packages/ui/src/components/SpanStrip/SpanStrip.module.css:150 (.stackHead::before)
- scenario: The lines are placed with physical `left: calc(… * 100%)` but centered with the logical `margin-inline-start: -1px`. Under `dir="rtl"` that margin becomes `margin-right`, so `left` isn't shifted at all. Each 2px line then sits 1px right of its time, beside fills and clip-paths that use physical insets. Use `margin-left`, to match `left`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: line
- cause: logical margin paired with physical offset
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

<!-- done: 4 findings, files read: 25 -->
