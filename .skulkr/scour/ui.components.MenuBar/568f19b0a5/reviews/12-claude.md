## Access-letter bindings also match by physical key, so on AZERTY/QWERTZ/Dvorak the wrong key opens a menu, and a letter can open another title's menu
- where: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:23 (codeOf), :38 (openBindings)
- scenario: Each `menu.open.<letter>` spec carries `code: Key<LETTER>` beside `key`, and `matchKeyOrCode` (packages/gestures/src/ui/match.ts:92) accepts a match on either. `code` names the QWERTY position, not the letter. On AZERTY, a bar with titles lettered `a` and `q`: Alt+A types `a` with `code` `KeyQ`, so it matches `menu.open.a` by key and `menu.open.q` by code, and which menu opens depends on how the bindings are ranked. With only an `a` title, Alt+Q (code `KeyA`) opens it too. On QWERTZ the same happens with y/z, and on Dvorak with most letters (Alt+U, physical `KeyF`, opens the `f` menu). The case the comment gives, where a modifier changes the character typed (macOS Option+F types `ƒ`) or a non-Latin layout is active, is already handled by `matchKeyEvent`'s `chordKey` fallback, which goes by the Latin letter the key bears. Expected: a chord matches only the title whose letter it types.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx
- size: line
- cause: physical `code` added to a letter binding that `key` + `chordKey` already cover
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
