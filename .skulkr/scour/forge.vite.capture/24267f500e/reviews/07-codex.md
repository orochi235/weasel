## Ref properties lose null and undefined in their displayed types
- where: packages/forge/src/vite/apiRef.ts:55 (memberEntry)
- scenario: A component exposes a handle with `selection: string | null` and `label?: string`. The dossier displays both as `string`, even though reading either through the handle can return a nullish value and the member entry carries no separate optional flag.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish stripping used for property display
- confidence: sure

## Ref unions discard conflicting member signatures
- where: packages/forge/src/vite/apiRef.ts:21 (refOf)
- scenario: A component accepting `React.Ref<TextHandle> | React.Ref<NumericHandle>` with `value: string` on the first handle and `value: number` on the second lists both target names but displays only the first value signature.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: first member wins by name across targets
- confidence: sure

## Default namespace re-exports are missed by default-export detection
- where: packages/forge/src/vite/ast.ts:195 (defaultSpecifierOf)
- scenario: A story using `export * as default from './metadata'` with the metadata module exporting the title and component has a runtime default export. The AST predicate only recognizes ExportSpecifier and answers false for the namespace specifier.
- evidence: read
- severity: low
- fix:
- size: function
- cause: namespace specifier omitted
- confidence: sure

## A ref present in only some prop variants can lose entire targets
- where: packages/forge/src/vite/apiTable.ts:37 (apiTable)
- scenario: A three-mode component has a text mode with `ref?: React.Ref<TextHandle>`, a numeric mode with `ref?: React.Ref<NumericHandle>`, and a static mode without a ref. For a nonshared prop, propsOf returns the first symbol plus all declaring symbols. apiTable reads the ref only from the first symbol, so the dossier omits the numeric handle.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiRef.ts
- size: function
- cause: ref extraction ignores nonshared prop symbols
- confidence: sure

## Arbitrary component factories can produce fictitious prop defaults
- where: packages/forge/src/vite/apiTable.ts:211 (destructuredDefaults)
- scenario: A typed factory `withCompactLayout(View)` returns a component that always supplies `density="compact"` when the caller omits density. If View destructures `density = 'comfortable'`, the generated API table claims the public component defaults to comfortable because it blindly follows the first call argument.
- evidence: read
- severity: low
- fix:
- size: function
- cause: all calls treated as transparent component wrappers
- confidence: sure

## Pixels evaluates viewport media queries at the story host width
- where: packages/forge/src/vite/capture/browser.ts:219 (render)
- scenario: In a 1440px workshop window, a nonisolated story can have a 600px host beside the workshop chrome. A story stylesheet using `@media (min-width: 1000px)` applies the wide layout on screen, but Pixels opens a 600px browser viewport and captures the narrow layout. The host should stay 600px while viewport-dependent styles see the workshop viewport.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/payload.ts, packages/forge/src/shell/loupe/capturePayload.ts
- size: design
- cause: viewport size conflated with host dimensions
- confidence: sure

## A failed context close can prevent the capture deadline from releasing the queue
- where: packages/forge/src/vite/capture/browser.ts:253 (shoot)
- scenario: Chromium hangs after context creation and stops answering both the rendering operation and context disposal. The deadline rejects the race, but shoot still awaits context.close() in finally. The timed-out request and every capture behind it remain pending, although the deadline is meant to free the queue.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unbounded cleanup after bounded rendering
- confidence: likely

## Files read
packages/forge/src/vite/apiReading.ts
packages/forge/src/vite/apiRef.ts
packages/forge/src/vite/apiTable.ts
packages/forge/src/vite/ast.ts
packages/forge/src/vite/autoTitle.ts
packages/forge/src/vite/bindings.ts
packages/forge/src/vite/build.ts
packages/forge/src/vite/capture/browser.ts
packages/forge/src/vite/capture/cache.ts
packages/forge/src/vite/capture/endpoint.ts
packages/forge/src/vite/capture/entries.ts
packages/forge/src/vite/capture/payload.ts
packages/forge/src/vite/componentGraph.ts

<!-- done: 7 findings, files read: 13 -->
