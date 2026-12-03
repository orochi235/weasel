# MenuBar findings

## Access-chord bindings match by physical key as well as by letter, so on a non-QWERTY layout one chord can open the wrong title, or two titles at once
- where: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:22 (codeOf), :37 (openBindings)
- scenario: each title's binding is `{ key: letter, code: Key<LETTER> }`, and the routing layer fires a spec on its `code` whatever key the press types (`conflictKeys.ts:69-79`: "each physical key `code` a key spec names, which fires it whatever key that press types"). On a French AZERTY layout, titles with access letters `a` and `q`: Alt with the key that types `q` (physical `KeyA`) matches title `q` by `key` and title `a` by `code`, so the dispatcher picks between them by ranking rather than opening `q`. On German QWERTZ, `y` and `z` collide the same way. On Dvorak, the `code` path opens the title under the QWERTY letter's physical key, which is not the letter shown underlined. The code fallback should only apply when the typed key is not a letter (as with macOS Option, which produces `ƒ`), not alongside the letter match.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx (or the routing key matcher)
- size: function
- cause: code fallback unconditional
- confidence: likely

## Arrowing off the only enabled menu reopens the same menu, which resets it
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:94 (neighbor), :163 (onEdge)
- scenario: a bar where every title but the open one is disabled. ArrowRight at the menu's edge calls `onEdge` → `neighbor` finds no enabled title and returns `key` itself → `show(key, 'keyboard')` mints a new `seq`, so `<OpenPanels key={seq}>` remounts. Open submenus and the highlighted row are thrown away, and focus jumps back to the first row. Nothing should happen. The same thing happens on a bar that has a single title.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: line
- cause: neighbor returns self, show not guarded
- confidence: sure

## `MenuBarHandle.focus` is documented as focusing the title that last had focus, but it focuses the last one the pointer opened
- where: packages/ui/src/components/MenuBar/menuBarHandle.ts:14; packages/ui/src/components/MenuBar/MenuBar.tsx:72 (show → setActive), :174 (barHandle.focus)
- scenario: Tab onto "File" (it takes focus), then open "View" with the mouse and close it. `show` calls `setActive('view')`, which makes View the tabbable title. F10 now focuses View, where the doc says File (the title that last had focus). Either the doc or the `setActive` in pointer-opened `show` is wrong. The two disagree about which title F10 and Tab return to.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx, packages/ui/src/components/MenuBar/menuBarHandle.ts
- size: line
- cause: doc/behavior disagree on active title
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
