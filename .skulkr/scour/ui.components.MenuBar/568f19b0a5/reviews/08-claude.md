# MenuBar findings

## Access-letter bindings pin the QWERTY key position, so on AZERTY/QWERTZ a title opens from the wrong key
- where: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:39 (openBindings, via codeOf at :22)
- scenario: The bar has a title with access `a` (French "Affichage"), on an AZERTY keyboard, with focus on a title. The user presses Alt plus the key labeled Q. That key reports `code: 'KeyA'` and `key: 'q'`. The binding spec `{ key: 'a', code: 'KeyA' }` matches it, because a spec that names a code matches the physical key whatever it types (packages/gestures/src/ui/match.test.ts:276-281). So the Affichage menu opens on Alt+Q. In the same way, on QWERTZ a title with `z` opens on Alt plus the key labeled Y. If titles declare both letters of a swapped pair (a/q, z/w, y/z), one keystroke matches both bindings, and the ranking rather than the typed letter decides which menu opens. The plain key spec would get this right without the code. The matcher already falls back to the physical letter when a modifier changes what the key types (Option+Z typing Ω still matches `z`; match.test.ts:295-297), and it refuses that fallback when the key types a different Latin letter (match.test.ts:301: AZERTY's `a` on KeyQ does not match `q`). The explicit `code` overrides that refusal.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/useMenuBarKeys.tsx
- size: line
- cause: explicit physical `code` added to a letter key spec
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
