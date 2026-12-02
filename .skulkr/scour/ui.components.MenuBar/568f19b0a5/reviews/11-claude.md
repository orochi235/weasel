# MenuBar findings

## F10 while a menu is open moves focus to a title but leaves the menu open
- where: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:89 (useMenuBarKeys, `menu.bar` invoker); packages/ui/src/components/MenuBar/MenuBar.tsx:166 (barHandle.focus)
- scenario: open File (focus moves into its panel), press F10. The `menu.bar` action has no eligibility and its dispatcher listens first, so `barHandle.focus()` focuses the tabbable title while `opened` stays set. File's panel stays drawn with `aria-expanded="true"` and focus outside it. ArrowRight on the title then moves between titles with File's panel still hanging under File, and the panel's own keys no longer work. A desktop menu bar closes its menus on F10, or toggles the bar off.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: focus handle ignores open menu state
- confidence: likely

## Hovering a disabled title while another menu is open leaves the old menu open
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:139 (onEnter), :66 (show)
- scenario: open File by pointer, slide the pointer onto Edit while Edit's `enableIf` fails. `onEnter` calls `show('edit', …)`, which returns early on `disabled.has(key)`. File's panel stays open under File while the pointer rests on Edit, so the pointer is on one title and the open menu belongs to another. A press on the disabled title does close the menu (`onPress` handles `opened && disabled`), so pointer press and pointer enter treat a disabled title two different ways.
- evidence: read
- severity: low
- size: line
- cause: early return before closing the current menu
- confidence: sure

## A pen with no hover toggles a menu shut on the tap that should switch to it
- where: packages/ui/src/components/MenuBar/MenuBarTitle.tsx:36 (onPointerEnter)
- scenario: with File open, tap Edit using a pen that cannot hover. Like touch, it fires `pointerenter` (buttons = 1) just before `pointerdown`. `onEnter(true)` opens Edit, React commits it before the discrete pointerdown, and `onPress` then sees `opened.key === 'edit'` and closes it. The guard excludes only `pointerType === 'touch'`, so the toggle bug its comment describes still happens for pens. The tap should leave Edit open.
- evidence: read
- severity: low
- size: line
- cause: guard keyed to touch, not to enter-with-press
- confidence: likely

## A run beside the menus remounts whenever its first leaf is hidden or shown, or a menu between two runs is hidden
- where: packages/ui/src/components/MenuBar/menuBarTitles.ts:33 (menuBarTitles), packages/ui/src/components/MenuBar/MenuBar.tsx:146
- scenario: the `other` run takes its React key from its first child's key, and the run is rebuilt from the post-condition schema `shown`. When a leaf at the head of a run flips its `showIf`, or a menu title separating two runs is hidden so the runs merge, the run's key changes. React unmounts and remounts that run's `PrefsBar`, which drops focus and any open popup or half-typed field in it. Example: the user is typing in a number field next to the menus while another value hides the leaf before it. Toggling a sibling should not remount the run.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: run key derived from post-condition first child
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
