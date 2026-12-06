## Compound component lookup can attribute a story to an unrelated binding
- where: packages/forge/src/vite/bindings.ts:94 (memberKey)
- scenario: A module declares both `const Panel = OtherPanel` and `const Tabs = Object.assign(Root, { Panel: ActualPanel })`. A story for `Tabs.Panel` resolves to the unrelated local `Panel`, so component/story associations use the wrong binding.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/moduleInfo.ts
- size: design
- cause: member resolution ignores the owner and actual member assignments
- confidence: sure

## A type-only default export qualifies a file as a story module
- where: packages/forge/src/vite/ast.ts:163 (isDefaultExport)
- scenario: A matched file has `interface Metadata {}`, `export type { Metadata as default }`, and a named export such as `export const Basic = { args: {} }`. The type-only declaration disappears at runtime, but the indexer's default-export gate passes and it can emit a story for the named export.
- evidence: read
- severity: low
- fix:
- size: line
- cause: default export predicate ignores exportKind
- confidence: sure

## API rows can omit null from the type of a required prop
- where: packages/forge/src/vite/apiTable.ts:121 (writtenType)
- scenario: A component uses `type Props<T> = { value: T }` instantiated with `string | null`. The declared type parameter differs from the instantiated type, so the fallback prints `string` and hides a valid value accepted by the component.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: non-nullable normalization applied to the displayed type
- confidence: sure

## Capture deadlines leave outbound fetches running
- where: packages/forge/src/vite/capture/browser.ts:87 (passThrough)
- scenario: An allowlisted image host accepts the request and stalls while sending its body. At the screenshot deadline the browser context closes and the next capture can start, but the Node fetch and its socket survive the context close. Repeated captures can accumulate these requests past the capture queue bound.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Node fetch lifetime is independent of the capture context and deadline
- confidence: sure

## Following a redirect requests its final resource twice
- where: packages/forge/src/vite/capture/browser.ts:101 (passThrough)
- scenario: An allowlisted image URL redirects to a one-use signed download on an allowlisted host. Forge consumes the first GET to that download, discards its response, and tells Chromium to redirect there. The browser's second GET receives the expired-token response, so the screenshot misses the image.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: manual redirect traversal discards the terminal response and sends a second request
- confidence: sure

## Capture POSTs fail through a same-origin reverse proxy
- where: packages/forge/src/vite/capture/endpoint.ts:74 (ownOrigin)
- scenario: Vite runs behind a TLS-terminating reverse proxy and its HTTP Host is explicitly allowed by Vite. Forge loads at the proxy's HTTPS origin and submits its same-origin capture POST, but the proxy URL matches neither the local HTTP socket nor Vite's printed URLs, so the endpoint returns 403.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: origin validation only recognizes backend addresses
- confidence: sure

## Idle browser shutdown can overlap the next Chromium launch
- where: packages/forge/src/vite/capture/browser.ts:165 (shut)
- scenario: A capture arrives while the idle timer's asynchronous browser close is still pending. The stored browser promise has already been cleared, so the capture launches another Chromium while the old one is still closing. A simultaneous explicit close can also resolve before the idle shutdown finishes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: in-flight shutdown is discarded before it settles
- confidence: sure

## Capture status checks for a different Chromium executable than capture launches
- where: packages/forge/src/vite/capture/browser.ts:45 (captureAvailability)
- scenario: A CI installation uses Playwright's `--only-shell` Chromium install. Default headless launch uses the installed headless shell, but chromium.executablePath() points at the uninstalled full Chromium, so the status endpoint tells the UI that Pixels is unavailable even though captures can launch. With a full-browser-only installation the result can be inverted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: availability checks the default browser executable instead of the selected headless executable
- confidence: likely

## A capture cached on one listening address can be returned on another
- where: packages/forge/src/vite/capture/endpoint.ts:206 (capture)
- scenario: A Vite server listens on all interfaces and a story displays the page's hostname or resolves a development asset based on it. Capture the same story and settings first over loopback and then over the LAN address. The second request gets the first PNG even though a fresh capture would render from a different socket origin.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache key omits the capture page URL
- confidence: sure

## The graph loses a component exposed through a namespace re-export
- where: packages/forge/src/vite/bindings.ts:71 (declaring)
- scenario: A barrel uses `export * as UI from './components'`. A story imports `{ UI }` from that barrel and declares `component: UI.Button`. Resolution reaches the namespace export and returns null before examining Button, leaving the graph's story source and dependency edges missing.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: namespace re-exports are discarded before resolving member accesses
- confidence: sure

## Exporting a const alias can split one component into two graph bindings
- where: packages/forge/src/vite/bindings.ts:66 (declaring)
- scenario: A component module exports `Button` and `const Primary = Button`. The Button story names Primary, while Toolbar imports and renders Button. The Button story is indexed under the Primary key and the Toolbar resolves the Button key, so the graph misses their dependency edge even though the parser records the alias.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: export resolution stops at a const alias
- confidence: sure

## Ref dossiers expose private and protected class members
- where: packages/forge/src/vite/apiTable.ts:173 (refOf)
- scenario: A class component exposed through a React ref declares `private resetInternal()` or a protected field. The checker includes those class members in the type's properties and Forge filters only by platform origin, so it documents members consumers cannot access through the ref.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ref member filtering ignores accessibility modifiers
- confidence: sure

## A getter-only ref property is documented as writable
- where: packages/forge/src/vite/apiTable.ts:195 (memberEntry)
- scenario: A ref handle is a class instance exposing `get width() { return this.size }` with no setter. The ref row reports readonly false because the getter has no explicit readonly modifier, although a caller cannot assign to width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readonly detection only checks explicit modifier flags
- confidence: sure

## API type formatting changes whitespace inside string literal types
- where: packages/forge/src/vite/apiTable.ts:125 (writtenType)
- scenario: A property signature declares `separator: '  ' | '\t'`. The API row collapses the two literal spaces into one, showing a different accepted value from the declaration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: whitespace normalization operates on raw type source
- confidence: sure

## Computed literal names lose destructuring defaults in API rows
- where: packages/forge/src/vite/apiTable.ts:230 (destructuredDefaults)
- scenario: A component destructures `{ ['aria-label']: label = 'Field' }` from its props. The API lists aria-label but omits its actual default or falls back to a stale JSDoc default, since the name is a ComputedPropertyName around a string literal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: binding key detection does not unwrap computed literals
- confidence: sure

## Inherited rows merge unrelated same-named types from one package
- where: packages/forge/src/vite/apiTable.ts:51 (apiTable)
- scenario: A skipped package has independent internal `Options` types in two modules. A component intersects imports of both types, each contributing different props. Forge combines the counts under one Options row although each declaring type should have its own row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited grouping uses package and name instead of declaration identity
- confidence: sure

## Skipped workspace types do not invalidate their inherited API counts
- where: packages/forge/src/vite/apiTable.ts:48 (apiTable)
- scenario: A skipped workspace package supplies an inherited props interface used only by a type import in the component. Add a property to that interface without touching the component. The skipped branch counted its existing props but omitted the interface file from the API's watch sources, so the displayed count can stay stale during development.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inherited branch exits before recording the declarations
- confidence: sure

## Ref dossiers omit valid targets after the first reference object
- where: packages/forge/src/vite/apiTable.ts:179 (refOf)
- scenario: A component declares `ref?: React.Ref<HTMLInputElement> | React.Ref<HTMLTextAreaElement>`. Forge stops after the first object-ref arm and shows only one DOM target even though callers can pass either ref.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ref extraction returns as soon as one union arm has current
- confidence: sure

## Hoisted build pages can retain nested URLs for HTML added by a Vite plugin
- where: packages/forge/src/vite/build.ts:25 (up)
- scenario: A pre-build transformIndexHtml hook inserts an image with a single-quoted src or a responsive srcset. With a relative base, Vite writes its processed asset URLs relative to node_modules/.forge while preserving those attribute forms. Hoisting only rewrites double-quoted src and href, so the inserted asset points outside the workshop deployment directory.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rebasing only recognizes two attribute names and one quote style
- confidence: likely

## Files read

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

<!-- done: 19 findings, files read: 11 -->
