## A title regaining focus with no relatedTarget (window refocus) forgets where focus came from
- where: packages/ui/src/components/MenuBar/useMenuBarFocus.ts:57 (focusMoves.onFocus)
- scenario: focus is on a canvas, F10 moves it to a title (returnTo = canvas). The user switches to another app and back; the browser fires focus on the title again with `relatedTarget === null`. `outside` is skipped for a non-Element, so `remember(null)` overwrites returnTo with null. Escape on the title then calls `leave`, which blurs to body instead of returning focus to the canvas. Only a focus arriving from a real element outside the bar should replace returnTo; a null relatedTarget should keep the old value.
- evidence: read
- severity: medium
- size: line
- cause: null relatedTarget treated as "came from outside"
- confidence: likely

## Any `[role="menu"]` on the page counts as part of the bar for remembering focus
- where: packages/ui/src/components/MenuBar/useMenuBarFocus.ts:43 (focusMoves.outside)
- scenario: focus is in an unrelated app menu (for example, a context menu with role="menu" that the app opened), and F10 or a pointer-opened title takes it. `outside(el)` is false because `el.closest('[role="menu"]')` matches the app's menu, so neither `onFocus` nor `opening` remembers it, and the old returnTo stays (stale or null). Leaving the bar then sends focus to the stale element or blurs to body. The check should match only this bar's own portaled panels.
- evidence: read
- severity: low
- size: function
- cause: "inside" check not scoped to this bar's menus
- confidence: likely

## A run's conditions that read a menu's setting see no default when `over` is given
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:154 (MenuBar, the `other` runs)
- scenario: the schema has a menu `view` with `grid` (default true) and a top-level leaf whose `showIf` reads `view.grid`, and `over` is some other alias-target schema. `shownMenuBar` judges with `barReader(schema, values, over)`, which falls back to the `schema` default, so the leaf is shown. The run is then drawn by `PrefsBar` with `schema=t.schema` (the run only) and `over=over`. Its own `barReader(t.schema, values, over)` finds no leaf at `view.grid` in either and reads undefined, so PrefsBar hides or disables the leaf that MenuBar kept. The two places answer the same condition differently, and the leaf disappears until `values` holds an explicit `view.grid`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx, packages/ui/src/components/PrefsBar/PrefsBar.tsx
- size: function
- cause: run drawn without the bar's full schema for defaults
- confidence: likely

## F10 with a menu open moves focus to a title and leaves the menu open
- where: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:86 (useMenuBarKeys, `menu.bar` action) / packages/ui/src/components/MenuBar/MenuBar.tsx:170 (barHandle.focus)
- scenario: open File with the keyboard, so focus is in its panel, and press F10. `menu.bar` has no eligibility and its handler only focuses the tabbable title, so focus leaves the panel and the File panel stays drawn with `aria-expanded` set. The arrow keys now walk the titles while the stale panel stays up, and `close` later finds focus outside the menu, so returnTo is never handed back. F10 should close the open menu, or put focus on its title through `close`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: F10 path bypasses close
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

<!-- done: 4 findings, files read: 10 -->
