## Two mounted MenuBars both answer F10, each focusing its own bar
- where: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:84 (useMenuBarKeys, `menu.bar` action)
- scenario: an app mounts two `MenuBar`s (e.g. one per pane/window). Each `MenuBarKeys` runs its own dispatcher with `keyboard: 'first'` on the window, and `menu.bar` has no `eligible`, so one F10 runs both invokers; focus lands on whichever bar's dispatcher ran last (or only the first, if the first stops propagation), not on a bar chosen by any rule such as the one holding or nearest focus.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx
- size: function
- cause: page-global key bound per instance with no arbitration
- confidence: likely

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

<!-- done: 1 findings, files read: 10 -->
