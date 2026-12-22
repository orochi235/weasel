## Nullable ref properties lose their null and undefined types
- where: packages/forge/src/vite/apiRef.ts:55 (memberEntry)
- scenario: A component exposes a ref handle with `element: HTMLElement | null` before mount → the API table shows `HTMLElement`, hiding the null check needed by consumers.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiRef.ts
- size: line
- cause: non-nullable type used for the property signature
- confidence: sure

## Ref target unions drop alternate signatures of the same member
- where: packages/forge/src/vite/apiRef.ts:22 (refOf)
- scenario: A component accepts either of two ref object types whose handles both expose `value`, one as a number and one as a string → the target names show both handles, but the value row shows only the first type.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiRef.ts
- size: function
- cause: first member wins by name
- confidence: sure

## A ref on several branches of a props union documents only the first branch
- where: packages/forge/src/vite/apiTable.ts:37 (apiTable)
- scenario: A discriminated component has two modes with different handle refs and a third mode without a ref → the table documents only the first handle, although the prop collector supplies both declaring symbols.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiRef.ts
- size: function
- cause: ref extraction discards nonshared declaring symbols
- confidence: sure

## A local prop can disappear when another union branch inherits its name
- where: packages/forge/src/vite/apiTable.ts:40 (apiTable)
- scenario: A native button variant inherits `size` from a skipped UI package, a second variant declares its own `size` enum, and a third has no `size` → ordering the native variant first hides the enum in an inherited count. Putting the enum variant first lists the prop.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiTable.ts
- size: function
- cause: skip classification checks only the representative symbol
- confidence: sure

## Namespace re-exports named default are missed by the indexer
- where: packages/forge/src/vite/ast.ts:203 (isDefaultExport)
- scenario: A story file uses `export * as default from './button-meta'`, where the target exports `title` and `component` as named values, and the story file exports its stories locally → the module has a runtime default meta object but Forge's default-export check misses it.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/indexFile.ts
- size: function
- cause: default specifier recognition excludes namespace exports
- confidence: sure

## A void expression can be treated as a supplied story value
- where: packages/forge/src/vite/ast.ts:167 (isUndefined)
- scenario: A story author sets `isolate: void setup()` so setup runs and the field stays undefined → the static story reader throws “isolate must be a string literal.” The same field written `void 0` is treated as absent.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/ast.ts
- size: line
- cause: void detection depends on operand syntax
- confidence: sure

## Compound component members assigned through a const alias resolve to the wrong binding
- where: packages/forge/src/vite/bindings.ts:119 (memberKey)
- scenario: A module defines `Root`, makes `const Tabs = Root`, assigns `Tabs.Panel = Body`, and exports `Tabs`. A story uses `Tabs.Panel` → import resolution canonicalizes the owner to `Root`, so the graph misses the assignment recorded under `Tabs` and can pick an unrelated top-level `Panel`.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/moduleInfo.ts
- size: function
- cause: member assignments and owner lookup use different alias identities
- confidence: sure

## Compound components defined in the story can lose their imported member's identity
- where: packages/forge/src/vite/bindings.ts:186 (componentOf)
- scenario: A story imports `Button`, declares `const Parts = Object.assign(Root, { Trigger: Button })`, and sets `component: Parts.Trigger` with title `Tabs/Trigger` → its graph reports no source even though the module records the member assignment to the imported Button.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/bindings.ts
- size: function
- cause: member traversal starts only from an imported root
- confidence: sure

## The screenshot deadline can leave the capture queue waiting for cleanup
- where: packages/forge/src/vite/capture/browser.ts:253 (shoot)
- scenario: Chromium stalls during a capture and also fails to answer the context-close command → the deadline fires, but the capture promise still waits on context close and every later queued capture remains blocked.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/browser.ts
- size: design
- cause: unbounded cleanup after the deadline race
- confidence: sure

## A TLS-terminating reverse proxy can make Pixels unavailable
- where: packages/forge/src/vite/capture/endpoint.ts:115 (ownOrigin)
- scenario: A workshop at `https://workshop.example.com` uses a TLS-terminating reverse proxy on 443 with an allowed host and an HTTP Vite backend on 5173. The status GET succeeds, but the browser's same-origin POST gets 403 unless its public origin is configured separately because the fallback compares the browser URL to the backend socket's scheme and port.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/endpoint.ts
- size: design
- cause: origin comparison assumes direct connections unless the public origin is configured
- confidence: sure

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

<!-- done: 10 findings, files read: 13 -->
