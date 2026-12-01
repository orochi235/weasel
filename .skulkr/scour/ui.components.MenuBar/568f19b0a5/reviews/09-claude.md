## MenuBar ignores an enclosing `Disabled` / `ReadOnly` scope: its titles still open and their rows still write
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:58 (MenuBar, `show`)
- scenario: `<Disabled><MenuBar schema={…} values={…} onChange={…} /></Disabled>` (or `<ReadOnly>`). `Disabled` is documented to disable "every kit control inside it", and `BarMenu` honors it (`useDisabled().disabled` blocks opening; `useReadOnly()` swaps `onChange` for a no-op so rows show values but change nothing). MenuBar reads neither: every title stays enabled (no `aria-disabled`), pressing one opens its menu, and choosing a checkbox/radio row calls `onChange` — the read-only scope's writes go through. The `other` runs drawn by `PrefsBar` beside the titles do honor the scope, so the same bar is half disabled. The access-letter key layer also keeps binding every title's letter.
- evidence: read (BarMenu.tsx:57-59, Disabled.tsx:44-71; no `useDisabled`/`useReadOnly` in MenuBar/)
- severity: medium
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: disabled/read-only decision answered in BarMenu but not in MenuBar
- confidence: likely

## Arrowing off the edge of a menu with no other openable title reopens the same menu from scratch
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:107 (`neighbor`) and :161 (`onEdge`)
- scenario: a bar with one title (or every other title disabled by `enableIf`); open it, highlight a lower row or open a submenu, press ArrowRight/ArrowLeft at the menu's edge. `neighbor` returns the same key, `show` mints a new `seq`, and `OpenPanels` (keyed by `seq`) remounts: the highlight jumps back to the first row and any open submenu closes. Expected: nothing happens (stay put), as when there is no neighbor.
- evidence: read
- severity: low
- size: line
- cause: onEdge does not skip when neighbor is the current key
- confidence: sure

## Files read
packages/ui/src/components/MenuBar/MenuBar.module.css
packages/ui/src/components/MenuBar/MenuBar.stories.module.css
packages/ui/src/components/MenuBar/MenuBar.stories.tsx
packages/ui/src/components/MenuBar/MenuBar.tsx
packages/ui/src/components/MenuBar/MenuBarTitle.tsx
packages/ui/src/components/MenuBar/index.ts
packages/ui/src/components/MenuBar/menuBarHandle.ts
packages/ui/src/components/MenuBar/menuBarTitles.ts
packages/ui/src/components/MenuBar/useMenuBarFocus.ts
packages/ui/src/components/MenuBar/useMenuBarKeys.tsx

<!-- done: 2 findings, files read: 10 -->
