## Ref documentation drops valid handles from some props unions
- where: packages/forge/src/vite/apiTable.ts:37 (apiTable)
- scenario: A component has two discriminated variants with differently typed refs and a third without a ref. The prop collector supplies both ref symbols, but the reader passes only the first to refOf. The second variant's accepted handle disappears from the API.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiRef.ts
- size: function
- cause: ref extraction ignores the per-variant symbols
- confidence: sure

## Ref documentation removes nullability from handle properties
- where: packages/forge/src/vite/apiRef.ts:55 (memberEntry)
- scenario: A handle exposes a property such as activeElement: HTMLElement | null. The member signature is displayed as HTMLElement, even though a caller must account for null when reading the handle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the callable probe also supplies the printed property type
- confidence: sure

## Same-named members of alternate ref handles lose their alternate signatures
- where: packages/forge/src/vite/apiRef.ts:22 (refOf)
- scenario: Two accepted ref objects hold different handles with a focus method, one accepting a string key and the other a numeric index. The displayed target shows both handle types, but the member table shows only the first focus signature.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: members deduplicated solely by name
- confidence: sure

## Callable prop signatures change meaning when null is appended
- where: packages/forge/src/vite/apiTable.ts:172 (withNullish)
- scenario: A prop is declared as a parenthesized callback type unioned with null. When the reader has to print an instantiated generic callback through the checker, it appends null to the bare arrow signature, displaying a callback returning a nullable value instead of a nullable callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: union arms joined without preserving function-type precedence
- confidence: sure

## Deleting a resolved file leaves a stale import answer after invalidation
- where: packages/forge/src/vite/componentGraph.ts:81 (invalidate)
- scenario: A graph resolves an extensionless import to Button.ts, then the caller removes Button.ts, leaving Button.tsx as the resolver's next candidate. Calling invalidate with the removed path and rebuilding retains the story importer's original resolution and loses the source. The Vite watcher works around this by clearing all resolutions on unlink, but the builder's own invalidate method leaves the stale answer.
- evidence: read
- severity: low
- fix:
- size: design
- cause: resolution eviction indexes only importers
- confidence: sure

## Bracket notation hides imported compound components from the graph
- where: packages/forge/src/vite/ast.ts:31 (dottedName)
- scenario: A story uses a statically known component such as Tabs['Panel'] in meta. The property access typechecks and renders the same component as Tabs.Panel, but the index supplies no component name and the graph loses its source and edges when the title supplies no matching import.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/componentOf.ts
- size: function
- cause: computed member access is rejected even for string literals
- confidence: sure

## Build hoisting rewrites URL-like text in the workshop title
- where: packages/forge/src/vite/build.ts:35 (up)
- scenario: A workshop titled `Examples of src="../../assets/icon.svg"` displays that title in dev, and the built page displays `Examples of src="./assets/icon.svg"`. The global regex scans inside the title text and processes it as an attribute.
- evidence: read
- severity: low
- fix:
- size: function
- cause: attribute matcher runs outside opening tags
- confidence: sure

## Capture forwarding drops cookies for allowlisted asset origins
- where: packages/forge/src/vite/capture/browser.ts:118 (passThrough)
- scenario: A story loads a public stylesheet from an allowlisted origin. The response sets a cookie that the same origin uses to serve a personalized image on a subsequent credentialed request. Although the forwarded response preserves Set-Cookie, Playwright's request.headers() omits cookie-related headers. The server receives the image request without the browser's cookie, and the capture shows the unauthenticated image.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: forwarding uses Playwright's filtered header accessor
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
<!-- done: 8 findings, files read: 13 -->
