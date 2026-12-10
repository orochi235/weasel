## Switching from one open menu to another while focus is in it hands focus back to the pre-bar element and forgets it
- where: packages/ui/src/components/MenuBar/useMenuBarFocus.ts:97 (useFocusBackOnLoss), with packages/ui/src/components/MenuBar/MenuBar.tsx:86 (show)
- scenario: Focus is in a text field or canvas; the user clicks File (focus.opening() remembers the field, the menu takes focus), then hovers Edit, or presses Right at a row's edge (`onEdge` → `show(to, 'keyboard')`). `show` sets a new `opened` with a fresh `seq`, so the old `<OpenPanels key={seq}>` unmounts in the same commit the new one mounts. The new OpenPanels builds its controller in a layout effect and `setController`s, so its panel (and the row that takes focus) only renders in a follow-up synchronous render. MenuBar's dependency-free layout effect runs in the first commit: `held` is the removed row, `activeElement` is `body`, so it calls `leave(null)`, which focuses the remembered field and clears `returnTo`. The field gets a spurious focus/blur pair (a text field's focus handlers, scroll-into-view), then the new menu takes focus back. When that menu then closes any way but Escape (a row picked, the title pressed again), `closed` → `leave` finds `returnTo` null and blurs, so focus drops to `body` instead of returning to the field. Should: keep focus within the bar's menus across a switch and keep `returnTo` for the final close.
- evidence: read (OpenPanels at packages/ui/src/components/Menu/ContextMenuHost.tsx:72-91 renders nothing until its layout-effect `setController`; no MenuBar test checks focus return after a switch)
- severity: medium
- fix: packages/ui/src/components/MenuBar/useMenuBarFocus.ts, packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: focus-loss check fires in the commit between old panels unmounting and new panels rendering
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
