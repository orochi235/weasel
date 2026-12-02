## F10 with a menu open moves focus to a title but leaves the menu open, stranding it
- where: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:89 (useMenuBarKeys, `menu.bar` invoker), packages/ui/src/components/MenuBar/MenuBar.tsx:170 (barHandle.focus)
- scenario: open File from the keyboard (focus goes into the menu), press F10. `menu.bar` has no eligibility and runs on the capture-phase dispatcher, so `barHandle.focus()` focuses the tabbable title; nothing closes the menu (`OpenPanels` does not dismiss on focus leaving, and `focus.closed` never runs). The menu stays drawn with `aria-expanded` true while focus sits on a title; ArrowRight then walks focus to Edit with File's menu still open under File, and typing into the menu no longer works until Escape. Expected: F10 with a menu open closes it (or leaves the bar), as a desktop menu bar does — at least it should not leave an open menu with focus outside it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: focus handle ignores open menu
- confidence: likely

## Left/Right off the only enabled title's menu remounts that same menu
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:160 (onEdge), packages/ui/src/components/MenuBar/MenuBar.tsx:103 (neighbor)
- scenario: a bar where every other title is disabled (or there is one title); open its menu, open a submenu or move the highlight, press Right on a row with no submenu. `neighbor` finds no other enabled title and returns the same key, and `show` builds a new `OpenMenu` with a new `seq`, so `OpenPanels` (keyed by seq) remounts: the highlight jumps back to the first row and any open submenu closes. Expected: the edge key does nothing when there is nowhere to go.
- evidence: read
- severity: low
- size: line
- cause: no same-key guard on edge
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
