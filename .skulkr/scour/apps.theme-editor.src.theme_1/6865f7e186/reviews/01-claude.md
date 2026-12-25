## A shorthand holding `var()` followed by one of its longhands in the same rule loses its tokens
- where: apps/theme-editor/src/theme/cssBlocks.ts:107 (blocksOf), read by cssCascade.ts `declarationsOf`
- scenario: `.spinner { border: 1.5px solid var(--wzl-fg-subtle); border-top-color: transparent; }` (ComboBox.module.css:21; the same shape is in EffectList.module.css:14 and InlineRange.module.css:30). Once a longhand overrides part of a var()-holding shorthand, the CSSOM can no longer write the shorthand, and `style.cssText` gives the remaining longhands with empty values (`border-right-color: ; border-width: ; …`). The original `var()` text is gone, so inspecting the element never lists `fg-subtle`. Worse, each empty longhand is taken as a real declaration (`setProperty(p, '')` lists nothing, so `[prop]` is used) and beats a lower rule's genuine value. The token should be listed. The browser test covers this only with the two declarations in separate rules, where cssText is intact.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/cssBlocks.ts, apps/theme-editor/src/theme/cssCascade.ts
- size: design
- cause: rule text recovered from cssText, which cannot serialize a partly overridden var() shorthand
- confidence: likely

## Tokens inside an invalid custom property declaration are reported as read
- where: apps/theme-editor/src/theme/inspect.ts:122 (tokensReadAt, readVar)
- scenario: `.btn { --a: color-mix(in srgb, var(--gone), var(--wzl-fg)); color: var(--a, var(--wzl-danger)); }`. `--gone` is set nowhere, so `--a` is invalid and `color` uses the fallback. `isValid` knows this and the fallback is followed, but `readVar` also follows every `var()` of the invalid `--a` unconditionally, so the result is `['fg', 'danger']`; editing `fg` changes nothing. It should follow a declared value only when that value is valid (and otherwise list only the fallback). Button's stance rules have this shape: `--wzl-focus-ring: color-mix(in oklab, var(--_s-recolor) 70%, var(--wzl-fg))` with `--_s-recolor` invalid wherever the theme sets no stance accent.
- evidence: read
- severity: medium
- size: line
- cause: declared value followed without checking its validity
- confidence: sure

## `@property` registrations are ignored, so an invalid registered token resolves to nothing instead of inheriting
- where: apps/theme-editor/src/theme/inspect.ts:55 (resolve) and :70 (isValid)
- scenario: kit stylesheets register `--wzl-accent`, `--wzl-focus-ring` and others with `@property … inherits: true; initial-value: CanvasText` (Button.module.css:350, Badge, Callout, Code) so that `--wzl-accent: var(--_s-recolor)`, when `--_s-recolor` is invalid, falls back to the inherited accent. `isValid` treats such a property as guaranteed-invalid, so `var(--wzl-accent, var(--x))` on a confirm Button follows and reports `--x`, which the browser never uses, and whatever the outer `--wzl-accent` alias below the pane reads is missed. Likewise a property registered `inherits: false` (Along's `--along-shown`) is still looked up on ancestors, and one with an initial value declared nowhere is called invalid. `blocksOf` drops the CSSPropertyRule because it has no `cssRules`.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/cssBlocks.ts, apps/theme-editor/src/theme/inspect.ts
- size: function
- cause: registered custom properties not modelled
- confidence: sure

## Pseudo-elements that are not rendered are counted
- where: apps/theme-editor/src/theme/inspect.ts:131 (tokensReadAt, pseudo loop)
- scenario: click the preview's Ghost button. `.button::before` reads `--wzl-button-gloss`, `--wzl-gloss` and `--wzl-motion-fast`, and `.variant_ghost::before { display: none }` removes that box. The cascade for `::before` still has its `opacity` winner, so `button-gloss` and `gloss` are listed and highlighted although the ghost button draws neither. The same happens for a `::before`/`::after` rule on an element where no rule gives it `content` (it generates no box). A `::before`/`::after` whose winning `content` is absent/`none`/`normal`, or whose `display` is `none`, should contribute nothing.
- evidence: read
- severity: medium
- size: function
- cause: pseudo-element existence never checked
- confidence: sure

## Logical and physical longhands never compete in the cascade
- where: apps/theme-editor/src/theme/cssCascade.ts:74 (longhandExpander), used by `put`
- scenario: `.a { width: var(--wzl-space-7); } .a.b { inline-size: var(--wzl-space-4); }`, or `padding-left: var(--wzl-space-3)` then a later `padding-inline-start: var(--wzl-space-5)`. In a horizontal left-to-right element these set the same used property and only the later wins, but winners are keyed `width` and `inline-size`, so both are in force and the overridden token is listed and jumped to. The kit mixes the two forms throughout (`padding-inline-*`, `inline-size`, `margin-inline-*` beside `padding`, `width`, `margin`). A logical longhand should be mapped to its physical one by the element's `direction` and `writing-mode` before winners are kept.
- evidence: read
- severity: medium
- size: function
- cause: longhand key not normalized for writing mode
- confidence: sure

## `all: unset` does not displace the declarations it resets
- where: apps/theme-editor/src/theme/cssCascade.ts:74 (longhandExpander)
- scenario: `.btn { color: var(--wzl-fg); } .btn.bare { all: unset; }`. Where the engine keeps `all` as one entry in a style declaration (Chromium expands it only while cascading), `scratch` lists just `all`, so the winner is recorded under `all`, `color` keeps its earlier winner and `fg` is reported though the element no longer reads it. DataGrid.module.css:50 uses `all: unset`. `all` has to cover every longhand except custom properties, `direction` and `unicode-bidi`.
- evidence: read
- severity: low
- size: function
- cause: `all` not expanded by the scratch style
- confidence: likely

## An invalid declaration in a style attribute hides the stylesheet's valid one
- where: apps/theme-editor/src/theme/cssCascade.ts:127 (cascadeAt)
- scenario: `<button class="btn" style="color: notacolor">` with `.btn { color: var(--wzl-fg); }`. The browser drops the invalid inline declaration and draws `fg`. The code reads the raw attribute text; `longhandExpander` lists nothing for the refused value and falls back to `[prop]`, so `color: notacolor` wins `color` as a style-attribute declaration and `fg` is not listed. The raw text also keeps comments, so `style="/* x */ color: var(--wzl-accent)"` becomes a property named `/* x */ color`, which displaces nothing, and the overridden stylesheet token is reported too. Stylesheet blocks come from the CSSOM and have neither problem.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/cssCascade.ts
- size: function
- cause: raw style attribute read instead of what the browser parsed
- confidence: sure

## A custom property cycle that carries a fallback is judged valid
- where: apps/theme-editor/src/theme/inspect.ts:78 (isValid)
- scenario: `.btn { --a: var(--a, var(--wzl-fg)); color: var(--a, var(--wzl-danger)); }`. A property that refers to itself is invalid at computed-value time whatever fallback it writes, so the browser uses `danger`. `isValid('--a')` finds the inner `--a` in `visiting`, calls that one reference invalid, then accepts its fallback and returns true for the whole property. `danger` is never listed. The comment above it states the right rule ("A custom property that reads itself is invalid"), but only a cycle with no fallback gets it. The same goes for a two-property cycle with a fallback.
- evidence: read
- severity: low
- size: function
- cause: a cycle treated as a missing reference rather than invalidating its members
- confidence: sure

## Declarations written directly in an `@scope` block are dropped
- where: apps/theme-editor/src/theme/cssBlocks.ts:111 (blocksOf, visit)
- scenario: `@scope (.card) { color: var(--wzl-fg); }`. Bare declarations in `@scope` apply to the scoping root with zero specificity, and the CSSOM holds them as a CSSNestedDeclarations rule. The guard takes such a rule only when `within?.kind === 'style'`, so inside a scope it falls through, has no `cssRules`, and is skipped: `fg` is not listed for the card. `selectorOf` already has a branch answering `:where(:scope)` for a scope's own declarations, which this guard makes unreachable.
- evidence: read
- severity: low
- size: line
- cause: guard excludes the scope context
- confidence: likely

## A nested selector that opens on a combinator and also names `&` loses its implied parent
- where: apps/theme-editor/src/theme/cssBlocks.ts:50 (absolute)
- scenario: `.item { + & { margin-top: var(--wzl-space-2); } }` means `.item + .item`. Where the CSSOM returns the selector as written, `absolute` sees an `&`, only substitutes it, and gives `+ :is(.item)`, which `matches` rejects, so the token is not listed. The other two contexts go through `relativeTo`, which prepends the parent for a branch opening on a combinator whether or not it holds `&`, and this function's own comment promises the same.
- evidence: read
- severity: low
- size: line
- cause: the `&` test runs before the leading-combinator test
- confidence: likely

## `&` inside an attribute value or string is rewritten as the parent selector
- where: apps/theme-editor/src/theme/cssBlocks.ts:50 (absolute), also `relativeTo` above it
- scenario: `.nav { a[href*="a&b"] { color: var(--wzl-accent); } }`. `includes('&')` is true because of the quoted text, so the branch is not made a descendant of `.nav`, and `replaceAll` turns the string into `"a:is(.nav)b"`. The rule matches nothing and `accent` is not listed. An unnested `[href*="a&b"]` is broken the same way, with `:root` written into the string.
- evidence: read
- severity: low
- size: function
- cause: `&` replaced textually rather than by token
- confidence: sure

## Comments inside a value are scanned for `var()` and quotes
- where: apps/theme-editor/src/theme/inspect.ts:18 (varsIn)
- scenario: a custom property's value keeps its source text, comments included. `--a: var(--wzl-fg) /* was var(--wzl-danger) */` reports `danger`. `--a: /* don't */ var(--wzl-fg) /* can't */` reports nothing, because STRING matches from one apostrophe to the other and removes the `var()` between them. `var(/* c */ --wzl-fg)` is not recognized either. Comments should be removed, token-aware, before strings are.
- evidence: read
- severity: low
- size: function
- cause: comments not stripped
- confidence: likely

## A custom property whose name has a non-ASCII or escaped character is misread
- where: apps/theme-editor/src/theme/inspect.ts:6 (VAR)
- scenario: `.btn { --größe: var(--wzl-space-md); width: var(--größe); }`. `[\w-]+` stops at `ö`, so the reference is read as `--gr`, declared nowhere, and `space-md` is not listed. With a fallback, `var(--größe, var(--wzl-space-sm))`, the character after the match is not a comma, so the fallback is lost as well.
- evidence: read
- severity: low
- size: line
- cause: ASCII-only identifier pattern
- confidence: sure

## Files read

apps/theme-editor/src/theme/api.ts
apps/theme-editor/src/theme/cssBlocks.ts
apps/theme-editor/src/theme/cssCascade.ts
apps/theme-editor/src/theme/cssMatch.ts
apps/theme-editor/src/theme/draft.ts
apps/theme-editor/src/theme/draftStorage.ts
apps/theme-editor/src/theme/entries.ts
apps/theme-editor/src/theme/exportFiles.ts
apps/theme-editor/src/theme/fixtures.ts
apps/theme-editor/src/theme/inspect.ts

<!-- done: 13 findings, files read: 10 -->
