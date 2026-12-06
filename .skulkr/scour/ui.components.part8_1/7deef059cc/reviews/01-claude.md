## An open span's label is cut short of the strip's end, and vanishes entirely while the span is narrower than its padding
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:63 (`.segment[data-open] > .label`)
- scenario: `.label` is a block child of `.segment`, so its percentage `max-width` resolves against the segment's *content* box, which is `share × W − 2 × space-3` (the segment is `box-sizing: border-box` with `padding: 0 var(--wzl-space-3)`). The rule multiplies that by `(1 − from) / share` as if the box were `share × W`, so the label's room is `(1 − from) × W − (1 − from) / share × 2 × pad` instead of about `(1 − from) × W − pad`. For an active span that has just begun (the common case for an open span: the last one on its stripe, a small `share`), e.g. W = 400px, from = 0.5, share = 0.1, pad = 6px, the label gets 140px where 194px is free. Once `share × W < 2 × pad` (a span a few seconds into a long window), the content box is 0, `max-width` computes to 0 and the label disappears altogether, which is exactly when the open overflow was meant to show it. It should reach the strip's end whatever the span's own width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: line
- cause: percentage max-width taken against the padded content box, scaled as if it were the border box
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
