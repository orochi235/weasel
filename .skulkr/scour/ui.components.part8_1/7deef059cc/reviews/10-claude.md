## An open segment's label width is computed against the segment's padded content box, so a narrow last span hides its label entirely
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:61 (`.segment[data-open] > .label` max-width)
- scenario: `.segment` is `box-sizing: border-box` with `padding: 0 var(--wzl-space-3)` (6px each side), so the `.label`'s percentage max-width resolves against `share·W − 12px`, not `share·W`. The rule `(1 − from) / share × 100%` therefore gives `(1 − from)·W − 12·(1 − from)/share` px instead of the rest of the window. For the story's own `Progress` run on a 400px strip, `patch` (30 s of 1 440 s, share ≈ 0.021) is 8px wide: its content box clamps to 0, the label's max-width is 0, and "patch" never shows, though nothing follows it and the comment says it should run to the strip's end. Wider open spans are cut short by `12(1 − from)/share − 6` px (60px short at from 0.5, share 0.1).
- evidence: read
- severity: medium
- size: line
- cause: percentage max-width measured against the padded content box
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
