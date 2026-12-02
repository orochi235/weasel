# Findings: ui.components.MenuBar

## A pen tap on another title while a menu is open closes every menu instead of switching
- where: packages/ui/src/components/MenuBar/MenuBarTitle.tsx:36 (onPointerEnter)
- scenario: File's menu is open; the user taps Edit with a pen that cannot hover (e.g. most touchscreen styluses). Such a pen fires `pointerenter` just before `pointerdown`, as touch does. The enter handler skips only `pointerType === 'touch'`, so it calls `onEnter` → `show('edit')`, and the following press sees `opened.key === 'edit'` and calls `close()`. The tap closes the menu bar when it should open Edit. This is the toggle the comment describes for touch, but the guard leaves out `pen`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBarTitle.tsx
- size: line
- cause: enter guard tests touch only, not pen
- confidence: likely

## Left/Right on a title stops on disabled titles, but Left/Right inside an open menu skips them
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:111 (onTitleKey), packages/ui/src/components/MenuBar/MenuBar.tsx:98 (neighbor)
- scenario: Titles are File, Edit (its `enableIf` fails), View. With focus on File and no menu open, ArrowRight moves to Edit, because `rovingTarget` is given `menus.map(() => true)`, so every title counts as enabled. With File's menu open, ArrowRight runs `onEdge` → `neighbor`, which skips Edit and opens View. One question, whether horizontal arrows stop on a disabled title, gets two different answers depending on whether a menu is open. `rovingTarget`'s own doc says arrows skip disabled items when given the real flags.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: line
- cause: enabled flags hard-wired to true in one path and read from `disabled` in the other
- confidence: sure

## Hovering across a title whose menu has no entries ends menu tracking
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:68 (show)
- scenario: A title is kept when every child is hidden by `showIf` (`keepEmpty: true` in `shownMenuBar`). With File open, the pointer slides over that title on its way to View. `onEnter` → `show(empty)` sets `opened` to null and focuses the empty title. When the pointer then reaches View, `opened` is null, so `onEnter` does nothing and View does not open. A desktop menu bar keeps tracking past a title that opens nothing, so the user has to click again.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: empty menu modeled as "nothing open", losing the bar's open mode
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

<!-- done: 3 findings, files read: 10 -->
