## Arrow keys on the titles stop on disabled titles, but Left/Right from an open menu skips them
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:110 (onTitleKey)
- scenario: titles File, Edit (enableIf fails), View. Focus on File, press ArrowRight → focus lands on the disabled Edit (`rovingTarget` gets `menus.map(() => true)`, so nothing counts as disabled). Open File's menu and press ArrowRight off a row → `neighbor` skips Edit and opens View. The same "next title" question has two answers depending on whether a menu is open. `rovingTarget`'s own contract is that arrows skip disabled items.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: line
- cause: enabled list hard-coded to all true; neighbor() answers it separately
- confidence: sure

## With one enabled title, Left/Right off its menu closes and reopens that same menu
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:98 (neighbor), :160 (onEdge)
- scenario: a bar with one title, or every other title disabled. Open it and press ArrowRight on a row with no submenu → `neighbor` falls through to `return key` → `show(sameKey, 'keyboard')` mints a new `seq`, so `OpenPanels` remounts (`key={opened.menu.seq}`). Any open submenu or row highlight resets to the first row. Expected: nothing happens, since there is no other title to move to.
- evidence: read
- severity: low
- size: line
- cause: onEdge doesn't check that neighbor actually moved
- confidence: sure

## F10 never focuses the bar while focus is in a text field, including the bar's own leaf controls
- where: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:89 (menu.bar binding)
- scenario: focus in a text or number field (e.g. the story's Zoom leaf drawn after the titles, or any app input), press F10 → the keyboard channel returns early at `packages/routing/src/interactions/dispatcher/channels/keyboard.ts:86` (`isEditableTarget && !fieldChord`), because F10 carries no Ctrl or Cmd, so `menu.bar` never runs. `MenuBarKeys`' doc says plainly "F10 focuses it". Desktop menu bars take F10 from a text field.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx, packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: function
- cause: channel treats every non-chord key in a field as typing; the binding cannot opt in
- confidence: likely

## F10 is consumed even when the bar has no title to focus
- where: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:89 (menu.bar invoker); MenuBar.tsx:170 (barHandle.focus)
- scenario: every title hidden by `showIf` (or a schema of only non-menu leaves) → `menu.bar` stays bound with no `eligible`. F10 runs `barHandle.focus`, which finds no `[role="menuitem"][tabindex="0"]` and does nothing, yet the immediate action counts as handled. So F10 is taken from the app's own bindings and from the browser for no effect.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx, packages/ui/src/components/MenuBar/MenuBarKeys props
- size: line
- cause: binding not conditioned on there being a title
- confidence: likely

## A title key containing whitespace breaks the menu's aria-labelledby
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:65 (titleId), :158
- scenario: schema child keyed `'my tools'` → title id `«r1»-my tools`, and the menu's `aria-labelledby="«r1»-my tools"` is parsed as two IDREFs, neither of which exists → the open menu has no accessible name. Keys are user-chosen object keys, so nothing stops a space.
- evidence: read
- severity: low
- size: line
- cause: raw schema key interpolated into an IDREF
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

<!-- done: 5 findings, files read: 10 -->
