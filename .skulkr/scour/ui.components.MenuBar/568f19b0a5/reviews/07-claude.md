## MenuBar ignores an enclosing `<Disabled>` / read-only scope that Bar, BarMenu and MenuButton honor
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:62 (MenuBar / show)
- scenario: an app wraps its top strip in the `Disabled` component (or a read-only scope) while a modal job runs. The `other` runs drawn through `PrefsBar`/`Bar` go disabled. BarMenu reads `useDisabled()` and opens nothing, and reads `useReadOnly()` to swap `onChange` for a no-op. MenuBar reads neither: its titles still open on press, F10 and the access chord, and rows in those menus still call `onChange` and trigger actions. So in one bar the menu titles stay live while the controls beside them are disabled. They should go disabled (no menu opens), and read-only should open menus whose rows change nothing, as BarMenu's do.
- evidence: read (BarMenu.tsx:57-64 does this; MenuBar.tsx has no `useDisabled`/`useReadOnly`; Bar.tsx and MenuButton.tsx also read them)
- severity: medium
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx, packages/ui/src/components/MenuBar/MenuBarTitle.tsx
- size: function
- cause: disabled/read-only context not consulted on the menu bar path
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
