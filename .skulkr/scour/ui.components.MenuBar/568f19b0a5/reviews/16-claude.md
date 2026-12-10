## A pointer-tracking bar resting on an empty title is never dismissed, so later hovers open menus with no press
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:78 (show)
- scenario: Press File (menu opens), slide the pointer onto a title whose group resolves to no rows. `show` sets `opened = { key, menu: null }`, so `OpenPanels` unmounts, and it is the only thing that dismisses (its `Panels` owns `useDismiss`). Now click anywhere else on the page, or tab away: nothing clears `opened`. Minutes later the pointer crosses any title, `onEnter` sees `opened && opened.key !== t.key`, and that title's menu opens on a bare hover with no press. It should behave as a closed bar: outside press, blur or focus leaving should clear the tracking state, as they close a drawn menu.
- evidence: read (ContextMenuHost.tsx:85-112: dismissal lives in `Panels`, mounted only while `opened.menu` is set)
- severity: medium
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: tracking state has no dismiss listener
- confidence: sure

## Switching menus with Left/Right or by hover bounces focus out of the bar and forgets where to return it
- where: packages/ui/src/components/MenuBar/useMenuBarFocus.ts:95 (useFocusBackOnLoss)
- scenario: Focus is in a text field X. Click File: `opening()` remembers X, the panel takes focus. Press Right (or hover Edit). `onEdge` → `show` → the `OpenPanels` key changes, so File's panel unmounts and Edit's `OpenPanels` mounts rendering nothing on its first commit (its controller is set in a layout effect and arrives on a second render). In that first commit MenuBar's own layout effect runs after its children's: `held` (File's row/panel) is disconnected and `activeElement` is `body`, so it calls `leave(null)`, which focuses X and clears `returnTo`. Edit's panel then focuses itself. Result: X gets a spurious focus/blur pair (commit-on-blur fields fire), and when Edit's menu later closes by choosing a row or an outside press, `closed` → `leave` finds `returnTo` null and just blurs, dropping focus to `body` instead of back to X.
- evidence: read (ContextMenuHost.tsx:61-91 builds the controller in `useLayoutEffect` and renders null until then; MenuPanel.tsx:47 focuses in a layout effect of the second commit)
- severity: medium
- fix: packages/ui/src/components/MenuBar/useMenuBarFocus.ts, packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: focus-loss check runs before the replacement menu has mounted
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

<!-- done: 2 findings, files read: 10 -->
