## Sequence's `strip` layout scrolls horizontally but cannot be reached or scrolled by keyboard when its cells hold nothing focusable
- where: packages/ui/src/components/Sequence/Sequence.tsx:94 (Sequence, the `<ol data-layout="strip">`)
- scenario: `<Sequence layout="strip" sweep={rangeSweep({ from: 0, to: 40, step: 1 })} caption={false}>{(d) => <span>{d}</span>}</Sequence>` (as the `Digits` story renders) overflows its width; in Safari, which does not make scroll containers focusable by default, a keyboard user cannot Tab to the list and so cannot scroll it to the steps past the edge. ShortcutSheet answers the same question the other way (`.parts` gets `tabIndex={0}` "so a keyboard can scroll a list that holds nothing focusable"), so the two components disagree on one decision.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Sequence/Sequence.tsx, packages/ui/src/components/Sequence/Sequence.module.css
- size: line
- cause: scroll container not focusable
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
