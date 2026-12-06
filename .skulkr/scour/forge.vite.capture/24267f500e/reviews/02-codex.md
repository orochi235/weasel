## API tables drop allowed null values from instantiated prop types
- where: packages/forge/src/vite/apiTable.ts:122 (writtenType)
- scenario: A component inherits value: T | null with T instantiated as string → Forge prints string because the generic declaration cannot be reused and the checker result has already discarded null. The table should show string | null.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiTable.ts
- size: function
- cause: non-nullable conversion conflates explicit nullability with optionality
- confidence: sure

## Ref API tables omit overloads
- where: packages/forge/src/vite/apiTable.ts:187 (memberEntry)
- scenario: An imperative handle exposes focus(id: string) and focus(index: number) as overloads → the ref table lists only the first signature and hides the numeric form callers can use.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiTable.ts
- size: function
- cause: only the first call signature is read
- confidence: sure

## Compound component links can resolve to unrelated declarations
- where: packages/forge/src/vite/bindings.ts:94 (memberKey)
- scenario: A module imports Panel from another file, declares a separate Body, and exports Tabs = Object.assign(Root, { Panel: Body }) → a story for Tabs.Panel resolves to the imported Panel instead of Body. The lookup never reads the owner's member assignment.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts, packages/forge/src/vite/moduleInfo.ts
- size: design
- cause: member resolution guesses by file-level name
- confidence: sure

## Capture timeouts leave outgoing fetches running
- where: packages/forge/src/vite/capture/browser.ts:87 (passThrough)
- scenario: A story loads an allowed image from a server that accepts the request but never finishes the response → the screenshot times out and Chromium's context closes, but Node's fetch and its connection can outlive the shot. Repeated captures can accumulate outstanding requests because no shot cancellation reaches the fetch or body reader.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/browser.ts
- size: function
- cause: Node fetch has no abort signal tied to the shot
- confidence: sure

## Capture availability checks the full browser when launch uses the headless shell
- where: packages/forge/src/vite/capture/browser.ts:46 (captureAvailability)
- scenario: Install Playwright Chromium with the supported --only-shell option → the status check reports Chromium missing because executablePath points at the full browser, even though the default headless launch can succeed. The reverse installation with --no-shell can report available while the default launch fails.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/browser.ts
- size: function
- cause: status and launch test different Chromium installations
- confidence: sure

## Capture cache can return a PNG from a different listening origin
- where: packages/forge/src/vite/capture/endpoint.ts:206 (serveCapture)
- scenario: Open the same dev server via loopback and its LAN address and capture a story that displays window.location.hostname → the second capture hits the first PNG because only the payload and allowlist are hashed, even though separate live captures would render from different page URLs.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/capture/endpoint.ts
- size: line
- cause: render URL missing from cache key
- confidence: sure

## A type-only default export is treated as story metadata
- where: packages/forge/src/vite/ast.ts:163 (isDefaultExport)
- scenario: A TypeScript file matched by a story glob contains export type { Props as default } and export const helper = 1 → defaultExportOf correctly finds no runtime meta, but isDefaultExport returns true and the indexer lists helper as a story. The file has no runtime default to support any stories.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/ast.ts
- size: line
- cause: default-export presence check ignores type-only flags
- confidence: sure

## API tables change spaces inside string literal types
- where: packages/forge/src/vite/apiTable.ts:125 (writtenType)
- scenario: A required prop is declared as label: 'New  York' | 'Chicago' → the table shows 'New York' as an allowed value even though TypeScript requires two spaces. Whitespace within literal tokens should survive display formatting.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/apiTable.ts
- size: line
- cause: whitespace collapse runs inside literal tokens
- confidence: sure

## A local alias for an imported component can erase the component graph link
- where: packages/forge/src/vite/bindings.ts:109 (componentOf)
- scenario: A story file imports Button, declares const DemoButton = Button, and uses component: DemoButton with title 'Controls/Buttons' → Forge finds no source or dependency link because neither DemoButton nor Buttons is an import key. The parser already records the local alias to Button.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts
- size: function
- cause: component lookup skips the recorded local alias map
- confidence: sure

## A namespace re-export hides the component source
- where: packages/forge/src/vite/bindings.ts:71 (declaring)
- scenario: A barrel uses export * as Widgets from './widgets', and a story imports { Widgets } and names Widgets.Button as its component → Forge cannot link to Button because declaring discards the namespace export before the requested member can be resolved. A direct namespace import from './widgets' works.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts
- size: function
- cause: resolution loses namespace identity through re-exports
- confidence: sure

## Capture can launch another Chromium while an idle browser is still closing
- where: packages/forge/src/vite/capture/browser.ts:165 (shut)
- scenario: A capture comes in just after the idle timer triggers but while Chromium's asynchronous close is pending → browser sees an empty slot and starts another instance. A server close during the same interval can also resolve before the idle close has finished.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/capture/browser.ts
- size: function
- cause: the closing promise is discarded before teardown settles
- confidence: sure

## Allowlisted redirects lose cookies required by the destination
- where: packages/forge/src/vite/capture/browser.ts:89 (passThrough)
- scenario: An allowed image service responds with a same-origin redirect that sets a cookie needed to fetch the image → Forge discards the intermediate Set-Cookie and follows the redirect with the original headers. Its final response to Chromium is a synthetic redirect without that cookie, so the image that works in the live story can fail in the capture.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/browser.ts
- size: design
- cause: redirect handling discards intermediate cookie updates
- confidence: sure

## Pixels rejects a workshop served on its configured reverse-proxy origin
- where: packages/forge/src/vite/capture/endpoint.ts:74 (ownOrigin)
- scenario: Set server.origin to the HTTPS origin of a local reverse proxy, and let it forward to Vite over HTTP → the workshop loads, but the browser's capture POST gets 403 because the HTTPS origin matches neither the backend socket nor the printed Vite URLs. The origin configured for the workshop should be accepted.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/endpoint.ts
- size: function
- cause: origin check omits the configured public server origin
- confidence: sure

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

<!-- done: 13 findings, files read: 11 -->
