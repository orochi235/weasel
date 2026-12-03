# MenuBar findings

## MenuBar ignores the `Disabled` / read-only context that `BarMenu` honors, so its titles still open and write
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:60 (MenuBar / show)
- scenario: an app wraps its chrome in `<Disabled>` (or a read-only context) holding both a `PrefsBar` with an `as: 'menu'` group and a `MenuBar`. The bar's `BarMenu` button opens nothing when disabled and swaps `onChange` for a no-op when read-only (`Bar/BarMenu.tsx:57-59`). The MenuBar never reads `useDisabled()` / `useReadOnly()`: its titles open, and checking "Grid" in the View menu calls `onChange`. The two ways of opening a menu group give two answers to the same question. It should treat a disabled context like `enableIf` failing for every title, and pass no-op writes when read-only.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx, packages/ui/src/components/MenuBar/MenuBarTitle.tsx
- size: function
- cause: context checks not carried over from BarMenu
- confidence: likely

## The non-menu runs are judged twice, the second time against a different root when `over` is passed
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:146 (MenuBar, `PrefsBar` for `other` runs)
- scenario: a `MenuBar` gets `over={appSchema}`, and a top-level leaf such as `zoom` has `showIf` reading `view.grid`, a flag inside a menu group of the bar's own `schema` that has no entry in `values`. `shownMenuBar` judges it with `barReader(schema, values, over)`, which reads `view.grid` from `schema`'s default (true), so `zoom` is kept. The run's `PrefsBar` is then given `schema={run}` and `over={over}`. It judges again through `barReader(run, values, appSchema)`, where `view.grid` is in neither, reads `undefined`, and hides `zoom` (or disables it, for `enableIf`). The result should be one judgment against the bar's whole schema. Without `over`, MenuBar passes `over={schema}` and the two readings agree.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: the run's PrefsBar loses the bar's schema as a fallback for reads
- confidence: likely

## An arrow off the edge with only one enabled title closes the open menu and reopens it
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:99 (neighbor), :155 (onEdge)
- scenario: every title except File is disabled (or File is the only title). With File's menu open, a submenu row highlighted, pressing ArrowRight on a row with no submenu calls `onEdge(1)`. `neighbor` finds no other enabled title and returns `'file'`, so `show('file', 'keyboard')` mints a new `seq`. `OpenPanels` is keyed by `seq`, so it remounts: the highlight resets to the first row and any submenu path is lost. Running off the edge with nowhere to go should leave the menu as it is.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: line
- cause: neighbor returns self and onEdge shows it unconditionally
- confidence: sure

## A title hidden while it has focus drops focus to the body, with no handback
- where: packages/ui/src/components/MenuBar/useMenuBarFocus.ts:79 (useFocusBackOnClose)
- scenario: a keyboard user has focus on the View title (no menu open; `returnTo` holds the canvas they came from). A value change makes View's `showIf` fail, and the title unmounts. Focus falls to `document.body`. `useFocusBackOnClose` acts only when `open` goes from true to false, so nothing returns focus to `returnTo` or moves it to a remaining title. The same handback a closed menu gets (or a move to the next title) should apply.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/useMenuBarFocus.ts, packages/ui/src/components/MenuBar/MenuBar.tsx
- size: function
- cause: focus recovery keyed only to the menu closing
- confidence: likely

## A title's id is built from its raw schema key, so a key with whitespace breaks `aria-labelledby`
- where: packages/ui/src/components/MenuBar/MenuBar.tsx:67 (titleId)
- scenario: with a top-level menu group keyed `'my menu'`, the button's id is `:r1:-my menu`. `OpenPanels` gets `labelledBy=":r1:-my menu"`, which `aria-labelledby` reads as two IDREFs, so neither matches and the open menu has no accessible name. The id should be built from something free of whitespace, such as the title's index or an escaped key.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: line
- cause: unescaped user key in an IDREF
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
