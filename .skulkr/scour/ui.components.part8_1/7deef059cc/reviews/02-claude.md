## An open span's label is cut far short of the strip's end, or hidden entirely, when the span is narrow
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:65 (`.segment[data-open] > .label` max-width)
- scenario: The rule means "the rest of the window, as a multiple of the segment's own width": `calc((1 - from) / share * 100%)`. But the label's `100%` is the segment's *content* box, and `.segment` is `box-sizing: border-box` with `padding: 0 var(--wzl-space-3)` (6px each side). So the content width is `share·W − 12px`, clamped at 0, and the max-width works out to `(1 − from)·W − 12px·(1 − from)/share`. The narrower the span, the bigger that shortfall. Example: a 600px strip whose last span on a stripe starts at `from` 0.66 with share 0.0125 (7.5px wide, as `p` in the Stacked story would be if it had a label). Its content box is 0, so the label's max-width is 0 and the label disappears, even though 200px of empty track follow it. A 20px open span at `from` 0.4 gets 144px instead of about 348px. The rule is meant to let an open span's label run on over the empty track, and the cases where that matters most are a span that has just started or a short last step, and those are exactly the narrow ones.
- evidence: read (`.segment` padding and box-sizing at :34–36, `.label` rules at :55–66; `open` in spanLayout.ts:88; `--wzl-space-3: 6px` in tokens.css)
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: line
- cause: percentage resolved against the padded segment's content box, not the strip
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

<!-- done: 1 findings, files read: 25 -->
