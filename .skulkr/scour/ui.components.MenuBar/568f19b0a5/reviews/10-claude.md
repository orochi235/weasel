# MenuBar audit findings

## MenuBar ignores an enclosing `Disabled` / read-only scope, which `Bar` and `BarMenu` honor
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:66 (show), packages/ui/src/components/MenuBar/MenuBar.tsx:126 (title `disabled` prop)
- scenario: a `<MenuBar>` placed inside a `Disabled` region (or a read-only one, e.g. via `holdScope`) → each title still opens its menu on a press, arrow/Enter, or Alt+letter, and toggling a row such as View › Grid calls `onChange`. `BarMenu` in the same scope opens nothing when `useDisabled().disabled` holds, and swaps `onChange` for a no-op under `useReadOnly()` (packages/ui/src/components/Bar/BarMenu.tsx:57-59). `Bar` disables every cell (Bar.tsx:96). So the same menu group behaves two different ways depending on whether a bar or a menu bar draws it. MenuBar should read `useDisabled()` and `useReadOnly()`: disabled marks every title `aria-disabled`, opens nothing, and leaves every access letter unbound; read-only passes a no-op `onChange` to `resolve`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: disabled/read-only context not consulted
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

<!-- done: 1 findings, files read: 10 -->
