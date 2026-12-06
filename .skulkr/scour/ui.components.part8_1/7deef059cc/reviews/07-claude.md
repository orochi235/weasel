## Stacked strips overlap their neighbor's border by half a pixel, not one, so the shared line doubles
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:137 (.row + .row > .strip)
- scenario: `SpanStrips` with two or more rows. Each strip is a grid item in a row track exactly `--span-strip-height` tall, and `.stack` sets `align-items: center`. The `margin-top: -1px` makes the strip's margin box 1px shorter than its track, so centering puts that box 0.5px down, and the border box starts at -0.5px. Neighbors then overlap by 0.5px instead of 1px: the line between rows is drawn about 1.5px thick, on a half-pixel edge, instead of the "one border line between neighbors" the stack promises.
- evidence: read
- severity: low
- size: line
- cause: negative margin under align-items: center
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
