## An open span's label cap ignores the segment's padding, so a narrow open span's label shrinks to nothing
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:63 (`.segment[data-open] > .label`)
- scenario: `max-width: calc((1 - from) / share * 100%)` resolves `100%` against the segment's content box, which is `share × W − 2 × space-3` (`box-sizing: border-box`, `padding: 0 var(--wzl-space-3)`), not `share × W` as the formula assumes. So the cap comes out as `(1 − from) × W − 2p × (1 − from) / share`, and the error grows as the span narrows. Take a 600px strip, an open span at `from` 0.5 with `share` 0.02 (12px wide), and p = 6px: the content box is 0, so the cap is 0 and the label disappears. That is exactly the case the open-label overflow exists for. The label should get the rest of the window, 300px less the inset. Wider open spans also lose `2p(1 − from)/share` px and truncate early.
- evidence: read
- severity: medium
- size: line
- cause: percentage resolved against content box, formula assumes border box
- confidence: likely

## Two shortcuts the formatter can't write collapse into one chip with an `undefined` key
- where: packages/ui/src/components/ShortcutSheet/ShortcutSheet.tsx:32 (distinctChips)
- scenario: `formatShortcutParts` returns `undefined` for a shortcut it cannot write (`packages/gestures/src/ui/formatShortcut.ts:53`). `JSON.stringify(undefined)` is `undefined`, not a string. So the first such shortcut gets id `undefined` (used as a React key, typed as `string`), and every later unwritable shortcut on the row is dropped as a "duplicate". A row whose only shortcuts are unwritable renders an empty keys cell rather than "No key". `keyNames` in `sheetRows.ts` already guards against `parts` being falsy; this path doesn't.
- evidence: read
- severity: low
- size: function
- cause: unguarded undefined from formatShortcutParts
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
