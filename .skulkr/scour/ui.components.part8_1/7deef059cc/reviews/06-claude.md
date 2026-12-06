## An open span's label is capped against the segment's padded-out content box, so a short last span loses its label instead of running to the strip's end
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:63 (`.segment[data-open] > .label`)
- scenario: `max-width: calc((1 - from) / share * 100%)` resolves `100%` against the segment's content box, which is its width less `2 × --wzl-space-3` (12px) of padding under `box-sizing: border-box`. A live run whose last span has just begun (from 0.5, share 0.02 of a 600px strip, so a 12px segment) has a 0px content box, so the label's max-width is 0 and the label vanishes, where the rule's comment promises it runs to the strip's end (~300px). Wider open spans are cut short too: the cap falls `(1 - from) / share × 12px` before the strip's end (from 0.3, share 0.1 ends ~84px early).
- evidence: read (spanLayout.ts:88 sets `open` when nothing follows the span on its stripe; tokens.css sets `--wzl-space-3: 6px`)
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: line
- cause: percentage of content box, not border box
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
